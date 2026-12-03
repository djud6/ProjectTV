"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProgress } from "./actions";
import { formatTimestamp, needsConfirmation, parseTimestamp, type ProgressValue } from "./helpers";

type Props = {
  showId: string;
  editions: { id: string; name: string; is_default: boolean }[];
  episodes: { episode_order: number; display_code: string }[];
  saved: ProgressValue;
};

export function ProgressEditor({ showId, editions, episodes, saved }: Props) {
  const router = useRouter();
  const [editionId, setEdition] = useState(saved.editionId ?? editions.find(e => e.is_default)?.id ?? "");
  const [episode, setEpisode] = useState(saved.episode);
  const [completed, setCompleted] = useState(saved.episodeCompleted);
  const [timestamp, setTimestamp] = useState(formatTimestamp(saved.positionSeconds));
  const [confirmation, setConfirmation] = useState<ProgressValue | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const label = (value: ProgressValue) => value.episode === 0 ? "Not started" : `${episodes.find(e => e.episode_order === value.episode)?.display_code ?? `E${value.episode}`} ${value.episodeCompleted ? "(finished)" : `at ${formatTimestamp(value.positionSeconds)}`}`;

  function save(value: ProgressValue) {
    startTransition(async () => {
      const result = await setProgress({ showId, ...value });
      setConfirmation(null);
      setMessage(result.ok ? "Progress saved." : "Could not save progress. Please try again.");
      if (result.ok) router.refresh();
    });
  }

  return <section className="space-y-3 rounded-lg border p-4" aria-label="Your progress">
    <h2 className="text-xl font-medium">Your progress</h2>
    <p>Saved: {label(saved)}{saved.editionId && ` · ${editions.find(e => e.id === saved.editionId)?.name ?? "Edition unavailable"}`}</p>
    <form className="space-y-3" onChange={() => setConfirmation(null)} onSubmit={event => {
      event.preventDefault();
      const seconds = completed || episode === 0 ? 0 : parseTimestamp(timestamp);
      if (seconds === null) { setMessage("Enter a timestamp as minutes:seconds, such as 23:10."); return; }
      const next = { editionId: editionId || null, episode, positionSeconds: seconds, episodeCompleted: episode > 0 && completed };
      if (needsConfirmation(saved, next)) setConfirmation(next); else save(next);
    }}>
      <label className="block">Edition <select value={editionId} onChange={e => setEdition(e.target.value)} disabled={pending}>
        <option value="">Unspecified edition</option>{editions.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select></label>
      <label className="block">Episode <select value={episode} onChange={e => setEpisode(Number(e.target.value))} disabled={pending}>
        <option value={0}>Not started</option>{episodes.map(e => <option key={e.episode_order} value={e.episode_order}>{e.display_code}</option>)}
      </select></label>
      {episode > 0 && <><label className="block"><input type="checkbox" checked={completed} onChange={e => setCompleted(e.target.checked)} disabled={pending} /> I finished this episode</label>
        {!completed && <label className="block">I&apos;m at (minutes:seconds) <input value={timestamp} onChange={e => setTimestamp(e.target.value)} disabled={pending} placeholder="23:10" /></label>}</>}
      <button disabled={pending} className="rounded border px-3 py-2">Save progress</button>
    </form>
    {confirmation && <div role="group" aria-label="Confirm progress" className="space-y-2">
      <p>This unlocks discussion up to {label(confirmation)} in the selected edition.</p>
      <button type="button" disabled={pending} onClick={() => save(confirmation)} className="rounded border px-3 py-2">Confirm progress</button>{" "}
      <button type="button" disabled={pending} onClick={() => setConfirmation(null)}>Cancel</button>
    </div>}
    <p role="status">{pending ? "Saving…" : message}</p>
  </section>;
}
