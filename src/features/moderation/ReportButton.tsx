"use client";

import { useId, useState, useTransition } from "react";
import { reportContent } from "./actions";
import type { ReportKind } from "./report";
import type { ReportTargetType } from "./targets";

const kinds: { value: ReportKind; label: string }[] = [
  { value: "spoiler", label: "Spoiler" },
  { value: "abuse", label: "Harassment or abuse" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Something else" },
];

type Props = {
  targetType: ReportTargetType;
  targetId: string;
  /** Called after a successful report, e.g. so the caller can hide a reported spoiler at once. */
  onReported?: (kind: ReportKind) => void;
};

export function ReportButton({ targetType, targetId, onReported }: Props) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ReportKind>("spoiler");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm underline focus-visible:ring-2">
        Report
      </button>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await reportContent({ targetType, targetId, kind, note: note || undefined });
      if (result.ok) {
        setMessage("Thanks, we'll take a look.");
        onReported?.(kind);
      } else {
        setMessage(result.error === "not_implemented" ? "Reporting isn't available yet." : "Couldn't send report.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border p-3 text-sm">
      <fieldset>
        <legend className="font-medium">What&apos;s wrong?</legend>
        {kinds.map((k) => (
          <label key={k.value} className="flex items-center gap-2">
            <input
              type="radio"
              name={`${id}-kind`}
              value={k.value}
              checked={kind === k.value}
              onChange={() => setKind(k.value)}
            />
            {k.label}
          </label>
        ))}
      </fieldset>
      <label htmlFor={`${id}-note`} className="block">
        Details (optional)
      </label>
      <textarea
        id={`${id}-note`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        className="w-full rounded-md border p-2"
      />
      {message && <p role="status">{message}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="rounded-md border px-3 py-1 focus-visible:ring-2">
          {pending ? "Sending…" : "Send report"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 py-1 focus-visible:ring-2">
          Cancel
        </button>
      </div>
    </form>
  );
}
