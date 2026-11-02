"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Toast } from "@/components/ui";
import { cancelEvent, rsvp, unrsvp } from "./actions";
export function EventControls({ id, token, host, attending, cancelled }: { id: string; token?: string; host: boolean; attending: boolean; cancelled: boolean }) {
 const [error,setError] = useState(""); const [busy,setBusy] = useState(false); const router=useRouter();
 async function run(action: () => Promise<void>) {
  setBusy(true); setError(""); try { await action(); router.refresh(); } catch(e) { setError(e instanceof Error ? e.message : "Unable to update event."); } finally { setBusy(false); }
 }
 return <div className="grid gap-3">
 {!cancelled && !attending && <Button disabled={busy} onClick={() => run(() => rsvp({ eventId: id, token: token ?? null }))}>RSVP</Button>}
 {attending && <Button disabled={busy} onClick={() => run(() => unrsvp(id))}>Remove RSVP</Button>}
 {host && !cancelled && <Button variant="danger" disabled={busy} onClick={() => run(() => cancelEvent(id))}>Cancel event</Button>}
 {error && <Toast tone="error" message={error}/>}</div>;
}
