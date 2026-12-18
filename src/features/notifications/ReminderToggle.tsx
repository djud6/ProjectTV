import { ReminderForm } from "./ReminderForm";
import { createClient } from "@/lib/supabase/server";

export async function ReminderToggle({ eventId }: { eventId: string }) {
  const db = await createClient();
  const { data, error } = await db.from("event_reminders").select("sent_at")
    .eq("event_id", eventId).maybeSingle();
  if (error) return <p>Reminders unavailable.</p>;
  if (data?.sent_at) return <p>Reminder sent.</p>;
  return <ReminderForm eventId={eventId} enabled={!!data} />;
}
