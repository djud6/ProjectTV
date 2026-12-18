"use client";

import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { deleteAccount, type DeleteAccountState } from "./account-actions";

export function DeleteAccountForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteAccount, {});
  return <form action={action} className="space-y-3">
    <p>This permanently deletes your account, progress, favourites, follows and RSVPs. Your comments stay in
      their threads as &ldquo;deleted&rdquo; with the text removed. This can&apos;t be undone.</p>
    <Input label={`Type ${username} to confirm`} name="confirmUsername" required autoComplete="off" disabled={pending} />
    <Button type="submit" variant="danger" disabled={pending}>{pending ? "Deleting…" : "Delete my account"}</Button>
    {state.error && <p role="alert" className="ui-error">{state.error}</p>}
  </form>;
}
