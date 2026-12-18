import { ReminderForm } from "./ReminderForm";
import { createClient } from "@/lib/supabase/server";

export async function ReminderToggle({ eventId, startsAt }: { eventId: string; startsAt: string }) {
  const db = await createClient();
  const { data, error } = await db.from("event_reminders").select("sent_at,sent_for_starts_at")
    .eq("event_id", eventId).maybeSingle()
    .overrideTypes<{ sent_at: string | null; sent_for_starts_at: string | null }, { merge: false }>();
  if (error) return <p>Reminders unavailable.</p>;
  if (data?.sent_at && data.sent_for_starts_at === startsAt) return <p>Reminder sent.</p>;
  return <ReminderForm eventId={eventId} enabled={!!data} />;
}
