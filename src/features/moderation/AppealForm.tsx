"use client";
import { useId, useState, useTransition } from "react";
import { requestAppeal } from "./actions";
import type { ReportTargetType } from "./targets";
export function AppealForm({ targetType, targetId }: { targetType: ReportTargetType; targetId: string }) {
  const id = useId();
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return <form onSubmit={e => { e.preventDefault(); startTransition(async () => {
    const result = await requestAppeal({ targetType, targetId, note });
    setMessage(result.ok ? "Review requested." : "Couldn't request review. Only the author may appeal removed content, once.");
  }); }}><label htmlFor={id}>Why should this removal be reviewed?</label><textarea id={id} required maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /><button disabled={pending}>Request review</button><p role="status">{message}</p></form>;
}
