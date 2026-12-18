import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { setReminder } from "./actions";

export async function ReminderToggle({ eventId }: { eventId: string }) {
  const db = await createClient();
  const { data, error } = await db.from("event_reminders").select("sent_at")
    .eq("event_id", eventId).maybeSingle();
  if (error) return <p>Reminders unavailable.</p>;
  if (data?.sent_at) return <p>Reminder sent.</p>;
  return <form action={setReminder.bind(null, eventId, !data)}>
    <Button type="submit" variant="secondary" aria-pressed={!!data}>
      Remind me 15 min before {data ? "(on)" : "(off)"}
    </Button>
  </form>;
}
