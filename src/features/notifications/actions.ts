"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function markRead(id: string) {
  const db = await createClient();
  const { error } = await db.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("id", z.string().uuid().parse(id)).is("read_at", null);
  if (error) throw new Error("Could not mark notification as read.");
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return;
  const { error } = await db.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id).is("read_at", null);
  if (error) throw new Error("Could not mark notifications as read.");
  revalidatePath("/", "layout");
}

export async function setReminder(id: string, enabled: boolean) {
  const event_id = z.string().uuid().parse(id);
  const db = await createClient();
  const reminders = db.from("event_reminders");
  const { error } = z.boolean().parse(enabled)
    ? await reminders.insert({ event_id })
    : await reminders.delete().eq("event_id", event_id);
  if (enabled && error?.code === "42501") {
    return "Reminders are unavailable. The event may have started. Refresh to check its status.";
  }
  if (error && error.code !== "23505") return "Could not update your reminder. Please try again.";
  revalidatePath(`/events/${event_id}`);
  return null;
}
