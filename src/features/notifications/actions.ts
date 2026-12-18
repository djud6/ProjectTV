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

export async function setReminder(id: string, enabled: boolean) {
  const event_id = z.string().uuid().parse(id);
  const db = await createClient();
  const reminders = db.from("event_reminders");
  const { error } = z.boolean().parse(enabled)
    ? await reminders.insert({ event_id })
    : await reminders.delete().eq("event_id", event_id);
  if (error && error.code !== "23505") throw new Error("Could not update reminder.");
  revalidatePath(`/events/${event_id}`);
}
