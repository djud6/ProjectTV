"use client";

import { useState, useTransition } from "react";
import { setProgress } from "./actions";

type Props = {
  showId: string;
  /** Progress to offer, e.g. the episode a watch party just finished. */
  suggestion: {
    editionId: string | null;
    episode: number;
    positionSeconds?: number;
    episodeCompleted?: boolean;
    /** Spoiler-free label such as "S1E5"; never the episode title. */
    label: string;
  };
  onDone?: (updated: boolean) => void;
};

/** Asks the viewer to confirm a progress update. Nothing changes unless they press Confirm. */
export function ProgressPrompt({ showId, suggestion, onDone }: Props) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<"ask" | "saved" | "dismissed" | "error">("ask");

  if (state === "saved") return <p role="status">Progress updated to {suggestion.label}.</p>;
  if (state === "dismissed") return null;

  const what = suggestion.episodeCompleted
    ? `you've finished ${suggestion.label}`
    : `you're on ${suggestion.label}`;

  function confirm() {
    startTransition(async () => {
      const result = await setProgress({
        showId,
        editionId: suggestion.editionId,
        episode: suggestion.episode,
        positionSeconds: suggestion.positionSeconds ?? 0,
        episodeCompleted: suggestion.episodeCompleted ?? false,
      });
      setState(result.ok ? "saved" : "error");
      onDone?.(result.ok);
    });
  }

  return (
    <div role="group" aria-label="Update your progress" className="rounded-lg border p-4">
      <p>Update your progress to say {what}?</p>
      <p className="text-sm opacity-70">This unlocks discussion up to that point.</p>
      {state === "error" && (
        <p role="alert" className="text-sm text-red-600">
          Couldn&apos;t save your progress. Please try again.
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={confirm}
          disabled={pending}
          className="rounded-md bg-black px-3 py-1.5 text-white focus-visible:ring-2 disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {pending ? "Saving…" : "Confirm"}
        </button>
        <button
          type="button"
          onClick={() => {
            setState("dismissed");
            onDone?.(false);
          }}
          disabled={pending}
          className="rounded-md border px-3 py-1.5 focus-visible:ring-2"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
