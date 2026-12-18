"use client";
import { useId, useState, useTransition } from "react";
import { moderateContent } from "./actions";
export function ModerationForm({ targetType, targetId, screenedEpisode }: { screenedEpisode?: number; targetType: string; targetId: string }) {
  const screened = screenedEpisode !== undefined;
  const id = useId();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return <form className="space-y-2" onSubmit={e => {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    startTransition(async () => {
      const until = String(data.get("until") || "");
      const result = await moderateContent({ targetType, targetId, action: data.get("action"), note: data.get("note"),
        episode: data.get("episode") ? Number(data.get("episode")) : undefined,
        seconds: data.get("seconds") ? Number(data.get("seconds")) : null,
        edition: data.get("edition") || null, until: until ? new Date(until).toISOString() : undefined });
      setMessage(result.ok ? "Action saved." : "Action failed. Check required fields and permissions.");
    });
  }}>
    <label htmlFor={`${id}-action`}>Action</label><select id={`${id}-action`} name="action">{(screened ? ["restore", "reclassify", "remove"] : ["hide", "remove", "restore", "reclassify", "warn", "suspend"])
      // Creator branding is show-level only (DB constraint), so it can't be reclassified.
      .filter(action => !(targetType === "creator_page" && action === "reclassify")).map(action => <option key={action} value={action}>{screened && action === "restore" ? "Publish" : action}</option>)}</select>
    <label className="block" htmlFor={`${id}-note`}>Resolution / warning note</label><textarea id={`${id}-note`} name="note" required maxLength={1000} className="border" />
    <label className="block" htmlFor={`${id}-episode`}>New boundary: episode order</label><input id={`${id}-episode`} name="episode" type="number" min={screened ? screenedEpisode + 1 : 0} className="border" />
    {!screened && <>
    <label className="block" htmlFor={`${id}-seconds`}>Seconds (blank means whole episode)</label><input id={`${id}-seconds`} name="seconds" type="number" min={0} className="border" />
    <label className="block" htmlFor={`${id}-edition`}>Edition UUID (optional)</label><input id={`${id}-edition`} name="edition" className="border" />
    <label className="block" htmlFor={`${id}-until`}>Suspend until</label><input id={`${id}-until`} name="until" type="datetime-local" />
    </>}
    <button disabled={pending} className="block rounded border p-2">Apply action and resolve</button><p role="status">{message}</p>
  </form>;
}
