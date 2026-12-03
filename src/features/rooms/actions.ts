"use server";
import { createClient } from "@/lib/supabase/server";
import { track } from "@/lib/analytics/track";
import { acceptPositionInput, chatInput, hostInput, roomId } from "./schema";

async function session() {
 const db = await createClient();
 const { data: { user } } = await db.auth.getUser();
 if (!user) throw new Error("Please sign in.");
 return db;
}
export async function joinRoom(input: unknown) {
 const id = roomId.parse(input); const db = await session();
 const { error } = await db.rpc("join_room", { p_event: id });
 if (error) throw new Error("Unable to join. The room may be unavailable, full or not started.");
 await track("room_joined", { eventId: id });
}
export async function leaveRoom(input: unknown) {
 const id = roomId.parse(input); const db = await session();
 const { error } = await db.rpc("leave_room", { p_event: id });
 if (error) throw new Error("Unable to leave room.");
}
export async function acceptPosition(input: unknown) {
 const p = acceptPositionInput.parse(input); const db = await session();
 const { error } = await db.rpc("accept_room_position", {
  p_event: p.eventId, p_episode: p.episode, p_seconds: p.seconds, p_edition: p.editionId,
 });
 if (error?.code === "PT409") return "moved";
 if (error) return "unavailable";
 return "accepted";
}
export async function sendChat(input: unknown) {
 const p = chatInput.parse(input); const db = await session();
 const { error } = await db.from("chat_messages").insert({ event_id: p.eventId, body: p.body });
 if (error) throw new Error("Unable to send. Check the room position, mute status or try again shortly.");
 await track("chat_sent", { eventId: p.eventId });
}
export async function hostAction(input: unknown) {
 const p = hostInput.parse(input); const db = await session();
 const { error } = await db.rpc("room_host_action", {
  p_event: p.eventId, p_action: p.action, p_user: p.userId,
  p_seconds: p.seconds, p_episode: p.episode, p_edition: p.editionId,
 });
 if (error) throw new Error("Unable to apply host action.");
}
