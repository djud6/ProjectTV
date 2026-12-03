"use client";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Button, Card, Input, Toast } from "@/components/ui";
import { ReportButton } from "@/features/moderation/ReportButton";
import { closePoll, createPoll, loadPolls, votePoll } from "./actions";

type Props = { episodeId: string | null; eventId: string | null; episode: number };
export function Polls({ episodeId, eventId, episode }: Props) {
 const [polls, setPolls] = useState<Awaited<ReturnType<typeof loadPolls>>>([]);
 const [message, setMessage] = useState("");
 const [hidden, setHidden] = useState<string[]>([]);
 const [pending, start] = useTransition();
 const refresh = useCallback(async () => {
  setPolls([]);
  setPolls(await loadPolls({ episodeId, eventId }));
 }, [episodeId, eventId]);
 useEffect(() => {
  let active = true;
  loadPolls({ episodeId, eventId }).then(p => { if (active) setPolls(p); })
   .catch(() => { if (active) setMessage("Sign in to see available polls."); });
  return () => { active = false; };
 }, [episodeId, eventId]);
 function run(action: () => Promise<unknown>) {
  start(async () => {
   try { const result = await action(); setMessage(typeof result === "string" ? result : "Saved."); await refresh(); }
   catch (e) { setPolls([]); setMessage(e instanceof Error ? e.message : "Unable to update polls."); }
  });
 }
 return <section aria-label="Polls" className="space-y-4">
  <h2 className="text-xl font-semibold">Polls</h2>
  <p>Counts include only votes cast at or before your saved progress. Voting does not update progress.</p>
  <Button disabled={pending} onClick={() => run(refresh)}>Refresh polls</Button>
  {message && <Toast message={message} onDismiss={() => setMessage("")} />}
  {polls.filter(p => !hidden.includes(p.id)).map(p => <Card key={p.id} className="space-y-3 p-4">
   <h3 className="font-semibold">{p.title}{p.closed ? " (closed)" : ""}</h3>
   <ReportButton targetType="poll" targetId={p.id} onReported={() => setHidden(h => [...h, p.id])} />
   {p.options.filter(o => !hidden.includes(o.id)).map(o => <div key={o.id} className="flex flex-wrap items-center gap-3">
    <Button disabled={pending || p.closed} onClick={() => run(() => votePoll({ pollId: p.id, optionId: o.id }))}>{o.label}</Button>
    <span>{o.votes} votes</span>
    <ReportButton targetType="poll_option" targetId={o.id} onReported={() => setHidden(h => [...h, o.id])} />
   </div>)}
   {p.canClose && !p.closed && <Button disabled={pending} variant="secondary" onClick={() => run(() => closePoll(p.id))}>Close poll</Button>}
  </Card>)}
  <details><summary>Create a poll</summary>
   <p>Generic text such as “Did you enjoy this episode?” and “Yes” / “No” can publish immediately. Other text awaits moderation. Room polls require the host. Saved progress must cover this episode.</p>
   <form className="space-y-3" onSubmit={e => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    run(() => createPoll({ episodeId, eventId, title: f.get("title"),
     options: [1, 2, 3, 4, 5, 6].filter(i => String(f.get(`option${i}`) ?? "").trim()).map(i => ({
      label: f.get(`option${i}`), episode: Number(f.get(`boundary${i}`)),
     })),
    }));
   }}>
    <Input label="Question" name="title" required maxLength={200} />
    {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="grid gap-2 sm:grid-cols-2">
     <Input label={`Option ${i}${i > 2 ? " (optional)" : ""}`} name={`option${i}`} required={i <= 2} maxLength={100} />
     <Input label={`Option ${i} spoiler episode (show-wide order)`} name={`boundary${i}`} type="number" min={episode} max={10000} defaultValue={episode} required />
    </div>)}
    <Button type="submit" disabled={pending}>Create poll</Button>
   </form>
  </details>
 </section>;
}
