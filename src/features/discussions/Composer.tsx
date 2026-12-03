"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createComment } from "./actions";
import { parseTimestamp } from "./schema";

type Props = {
  episodeId: string;
  /** The viewer's edition; timestamps are only meaningful within one cut. */
  editionId: string | null;
  parentId?: string;
  /** Later episodes the author may tag, by spoiler-free code. */
  laterEpisodes: { order: number; code: string }[];
};

const messages = {
  pending: "Posted. It will appear once it has been checked.",
  quarantined: "Thanks. A moderator will check it for spoilers before it appears.",
  rate_limited: "You're posting a lot. Wait a minute and try again.",
  error: "Couldn't post that. Please try again.",
};

export function Composer({ episodeId, editionId, parentId, laterEpisodes }: Props) {
  const id = useId();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function submit(data: FormData) {
    const scene = parseTimestamp(String(data.get("at") ?? ""));
    if (scene === undefined) {
      setMessage("Use a time like 23:10.");
      return;
    }
    const upTo = Number(data.get("upTo")) || null;
    startTransition(async () => {
      const r = await createComment({
        episodeId,
        body: String(data.get("body") ?? ""),
        parentId: parentId ?? null,
        sceneSeconds: editionId ? scene : null,
        editionId,
        spoilersUpTo: upTo,
      });
      if (!r.ok) {
        setMessage(r.error === "rate_limited" ? messages.rate_limited : messages.error);
        return;
      }
      form.current?.reset();
      setMessage(r.status === "published" ? null : messages[r.status]);
      router.refresh();
    });
  }

  return (
    <form ref={form} action={submit} className="space-y-2">
      <label htmlFor={`${id}-body`} className="block text-sm font-medium">
        {parentId ? "Reply" : "Add to the discussion"}
      </label>
      <textarea
        id={`${id}-body`}
        name="body"
        required
        maxLength={5000}
        rows={parentId ? 2 : 3}
        className="w-full rounded-md border p-2 focus-visible:ring-2"
      />
      <div className="flex flex-wrap items-end gap-3 text-sm">
        {!parentId && editionId && (
          <label className="flex flex-col">
            At (optional)
            <input name="at" placeholder="23:10" inputMode="numeric" className="w-24 rounded-md border px-2 py-1" />
          </label>
        )}
        {laterEpisodes.length > 0 && (
          <label className="flex flex-col">
            Contains spoilers up to
            <select name="upTo" defaultValue="" className="rounded-md border px-2 py-1">
              <option value="">This episode only</option>
              {laterEpisodes.map((e) => (
                <option key={e.order} value={e.order}>
                  {e.code}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-black px-3 py-1.5 text-white focus-visible:ring-2 disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {pending ? "Posting…" : "Post"}
        </button>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}
