"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { setReminder } from "./actions";

export function ReminderForm({ eventId, enabled }: { eventId: string; enabled: boolean }) {
  const [message, action, pending] = useActionState(setReminder.bind(null, eventId, !enabled), null);
  return <form action={action}>
    <Button type="submit" variant="secondary" aria-pressed={enabled} disabled={pending}>
      Remind me 15 min before {enabled ? "(on)" : "(off)"}
    </Button>
    {message && <p role="alert">{message}</p>}
  </form>;
}
