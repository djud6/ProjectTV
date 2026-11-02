"use client";
import { useState, useTransition } from "react";
import { blockUser, unblockUser } from "./actions";
export function BlockControl({ userId, initiallyBlocked }: { userId: string; initiallyBlocked: boolean }) {
  const [blocked, setBlocked] = useState(initiallyBlocked);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return <div><button disabled={pending} className="rounded border px-3 py-2" onClick={() => startTransition(async () => {
    const result = await (blocked ? unblockUser(userId) : blockUser(userId));
    if (result.ok) { setBlocked(!blocked); setMessage(blocked ? "User unblocked." : "User blocked."); }
    else setMessage("Couldn't update block.");
  })}>{blocked ? "Unblock user" : "Block user"}</button><p role="status">{message}</p></div>;
}

