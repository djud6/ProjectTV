"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Textarea, Select, Toast } from "@/components/ui";
import { createEvent, editEvent } from "./actions";
import type { EventRecord } from "./data";
export function EventForm({ episodes, event }: {
 episodes: { id: string; display_code: string }[]; event?: EventRecord;
}) {
 const router = useRouter(); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
 return <form className="grid gap-4" onSubmit={async e => {
  e.preventDefault(); setBusy(true); setError("");
  const f = new FormData(e.currentTarget);
  const input = { episodeId: f.get("episodeId"), title: f.get("title"), description: f.get("description"),
   startsAt: f.get("startsAt"), hostTimeZone: f.get("hostTimeZone"), visibility: f.get("visibility"),
   capacity: f.get("capacity") ? Number(f.get("capacity")) : null, spoilerMode: f.get("spoilerMode") };
  try { const id = event ? (await editEvent(event.id, input), event.id) : await createEvent(input);
   router.push(`/events/${id}`); router.refresh();
  } catch { setError("Unable to save. Check all fields and your hosting permissions."); }
  finally { setBusy(false); }
 }}>
 <Select label="Episode" name="episodeId" defaultValue={event?.episode_id}>{episodes.map(ep => <option key={ep.id} value={ep.id}>{ep.display_code}</option>)}</Select>
 <Input label="Title" name="title" required maxLength={120} defaultValue={event?.title}/>
 <Textarea label="Description" name="description" maxLength={3000} defaultValue={event?.description}/>
 <Input label="Start time with UTC offset (e.g. 2026-11-15T20:00:00-05:00)" name="startsAt" required defaultValue={event?.starts_at}/>
 <Input label="Host time zone (e.g. America/New_York)" name="hostTimeZone" required defaultValue={event?.host_time_zone ?? "UTC"}/>
 <Select label="Visibility" name="visibility" defaultValue={event?.visibility ?? "private"}><option value="private">Private invite</option><option value="public">Public (approved creators only)</option></Select>
 <Input label="Capacity (blank for unlimited)" name="capacity" type="number" min={1} max={10000} defaultValue={event?.capacity ?? ""}/>
 <Select label="Spoiler mode" name="spoilerMode" defaultValue={event?.spoiler_mode}><option value="first_watch">First watch</option><option value="rewatch">Rewatch ? episode spoilers</option></Select>
 <p>Events are gated to the whole episode. RSVP does not update your viewing progress or count as attendance.</p>
 {error && <Toast tone="error" message={error}/>}<Button type="submit" disabled={busy}>{busy ? "Saving?" : "Save event"}</Button>
 </form>;
}
