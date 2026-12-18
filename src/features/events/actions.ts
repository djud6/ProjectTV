"use server";
import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { screenComment } from "@/features/discussions/screen";
import { loadScreenEpisodes } from "@/features/discussions/screen-context";
import { track } from "@/lib/analytics/track";
import { eventId, eventInput, rescheduleInput, rsvpInput } from "./schema";

async function session() {
 const db = await createClient();
 const { data: { user } } = await db.auth.getUser();
 if (!user) throw new Error("Please sign in.");
 return { db, user };
}
function refresh(id: string) {
 revalidatePath("/events"); revalidatePath(`/events/${id}`);
}
async function screenEvent(id: string) {
 const admin = createServiceClient();
 const { data: event, error: eventError } = await admin.from("events")
  .select("title,description,show_id,spoiler_episode,episode_id")
  .eq("id", id).eq("status", "pending").maybeSingle();
 if (eventError || !event) return;

 const [{ data: scheduled, error: episodeError }, catalog] = await Promise.all([
  admin.from("episodes").select("season_id").eq("id", event.episode_id).maybeSingle(),
  loadScreenEpisodes(event.show_id),
 ]);
 const episodes = catalog?.get(event.show_id);
 if (episodeError || !episodes?.length) return;

 const verdict = screenComment(
  event.title + "\n" + event.description,
  event.spoiler_episode,
  episodes,
  // Read "episode 1" in the scheduled episode's season, not the earlier boundary's.
  scheduled?.season_id ?? null,
 );
 // A concurrent edit or moderation change can invalidate the screened text or boundary.
 await admin.from("events").update({ status: verdict.action === "publish" ? "published" : "quarantined" })
  .eq("id", id).eq("status", "pending").eq("title", event.title).eq("description", event.description)
  .eq("show_id", event.show_id).eq("spoiler_episode", event.spoiler_episode);
}
export async function createEvent(input: unknown) {
 const p = eventInput.parse(input);
 const { db, user } = await session();
 const { data, error } = await db.from("events").insert({
  host_id: user.id, author_id: user.id, episode_id: p.episodeId,
  title: p.title, description: p.description, starts_at: p.startsAt,
  host_time_zone: p.hostTimeZone, visibility: p.visibility, capacity: p.capacity,
  spoiler_mode: p.spoilerMode, status: "pending",
 }).select("id").single();
 if (error || !data) throw new Error("Unable to create event. Public hosts need creator approval.");
 await screenEvent(data.id);
 await track("event_created", { eventId: data.id });
 refresh(data.id); return data.id as string;
}
export async function editEvent(id: unknown, input: unknown) {
 const key = eventId.parse(id); const p = eventInput.parse(input);
 const { db, user } = await session();
 const { data, error } = await db.from("events").update({
  title: p.title, description: p.description, starts_at: p.startsAt,
  host_time_zone: p.hostTimeZone, visibility: p.visibility, capacity: p.capacity, spoiler_mode: p.spoilerMode, status: "pending",
 }).eq("id", key).eq("host_id", user.id).eq("episode_id", p.episodeId).select("id").single();
 if (error || !data) throw new Error("Unable to edit event.");
 await screenEvent(key);
 refresh(key);
}
export async function cancelEvent(id: unknown) {
 const key = eventId.parse(id); const { db } = await session();
 const { error } = await db.rpc("room_host_action", { p_event: key, p_action: "cancel" });
 if (error) throw new Error("Unable to cancel event."); refresh(key);
}
export async function rescheduleEvent(input: unknown) {
 const p = rescheduleInput.parse(input); const { db, user } = await session();
 const { error, data } = await db.from("events").update({ starts_at: p.startsAt, host_time_zone: p.hostTimeZone, status: "pending" })
  .eq("id", p.id).eq("host_id", user.id).select("id").single();
 if (error || !data) throw new Error("Unable to reschedule event.");
 await screenEvent(p.id);
 refresh(p.id);
}
export async function rsvp(input: unknown) {
 const p = rsvpInput.parse(input); const { db } = await session();
 const { error } = await db.rpc("rsvp_event", { p_event: p.eventId, p_token: p.token });
 if (error) throw new Error("Unable to RSVP. The event may be unavailable or full.");
 await track("rsvp", { eventId: p.eventId }); refresh(p.eventId);
}
export async function unrsvp(id: unknown) {
 const key = eventId.parse(id); const { db, user } = await session();
 const { error } = await db.from("rsvps").delete().eq("event_id", key).eq("user_id", user.id);
 if (error) throw new Error("Unable to remove RSVP."); refresh(key);
}
