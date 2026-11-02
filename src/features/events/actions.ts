"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
export async function createEvent(input: unknown) {
 const p = eventInput.parse(input);
 const { db, user } = await session();
 const { data, error } = await db.from("events").insert({
  host_id: user.id, author_id: user.id, episode_id: p.episodeId,
  title: p.title, description: p.description, starts_at: p.startsAt,
  host_time_zone: p.hostTimeZone, visibility: p.visibility, capacity: p.capacity,
  spoiler_mode: p.spoilerMode, status: "published",
 }).select("id").single();
 if (error || !data) throw new Error("Unable to create event. Public hosts need creator approval.");
 await track("event_created", { eventId: data.id });
 refresh(data.id); return data.id as string;
}
export async function editEvent(id: unknown, input: unknown) {
 const key = eventId.parse(id); const p = eventInput.parse(input);
 const { db, user } = await session();
 const { data, error } = await db.from("events").update({
  title: p.title, description: p.description, starts_at: p.startsAt,
  host_time_zone: p.hostTimeZone, visibility: p.visibility, capacity: p.capacity, spoiler_mode: p.spoilerMode,
 }).eq("id", key).eq("host_id", user.id).eq("episode_id", p.episodeId).select("id").single();
 if (error || !data) throw new Error("Unable to edit event.");
 refresh(key);
}
export async function cancelEvent(id: unknown) {
 const key = eventId.parse(id); const { db, user } = await session();
 const { error, data } = await db.from("events").update({ event_status: "cancelled" })
  .eq("id", key).eq("host_id", user.id).select("id").single();
 if (error || !data) throw new Error("Unable to cancel event."); refresh(key);
}
export async function rescheduleEvent(input: unknown) {
 const p = rescheduleInput.parse(input); const { db, user } = await session();
 const { error, data } = await db.from("events").update({ starts_at: p.startsAt, host_time_zone: p.hostTimeZone })
  .eq("id", p.id).eq("host_id", user.id).select("id").single();
 if (error || !data) throw new Error("Unable to reschedule event."); refresh(p.id);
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
