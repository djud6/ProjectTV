"use client";

import { useActionState, useState } from "react";
import { Button, Input } from "@/components/ui";
import { addSpoilerTerm, type TermState } from "./spoiler-term-actions";

type Show = { id: string; title: string; episodes: { episode_order: number; display_code: string }[] };

export function SpoilerTermForm({ shows }: { shows: Show[] }) {
  const [state, action, pending] = useActionState<TermState, FormData>(addSpoilerTerm, {});
  const [showId, setShowId] = useState(shows[0]?.id ?? "");
  const episodes = [...(shows.find((s) => s.id === showId)?.episodes ?? [])].sort((a, b) => a.episode_order - b.episode_order);
  return <form action={action} className="space-y-3 rounded border p-4">
    <fieldset disabled={pending} className="space-y-3">
      <legend className="font-semibold">Add a term</legend>
      <label className="block">Show
        <select name="showId" className="ui-control block w-full" value={showId} onChange={(e) => setShowId(e.target.value)}>
          {shows.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </label>
      <label className="block">Safe to mention from
        <select name="safeFromOrder" className="ui-control block w-full">
          {episodes.map((e) => <option key={e.episode_order} value={e.episode_order}>{e.display_code}</option>)}
        </select>
      </label>
      <Input label="Term (for example a contestant who arrives later)" name="term" required minLength={2} maxLength={80} autoComplete="off" />
      <Button type="submit">{pending ? "Adding…" : "Add term"}</Button>
      <p role="status" aria-live="polite">{state.error ? <span className="ui-error">{state.error}</span> : state.saved ? "Term added." : null}</p>
    </fieldset>
  </form>;
}
