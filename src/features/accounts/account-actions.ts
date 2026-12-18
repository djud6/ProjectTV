"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export type DeleteAccountState = { error?: string };

const deleteInput = z.object({ confirmUsername: z.string().trim().min(1) });

export async function deleteAccount(_: DeleteAccountState, form: FormData): Promise<DeleteAccountState> {
  const parsed = deleteInput.safeParse({ confirmUsername: form.get("confirmUsername") });
  if (!parsed.success) return { error: "Type your username to confirm." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Sign in to delete your account." };
  const { data: profile, error: profileError } = await db.from("profiles").select("username").eq("id", user.id).single();
  if (profileError) return { error: "Could not load your account. Try again." };
  if (profile.username.toLowerCase() !== parsed.data.confirmUsername.toLowerCase()) {
    return { error: "That doesn't match your username." };
  }

  // Service role only after the signed-in user has been confirmed above; it targets their id alone.
  // Storage objects first: a user who still owns files can't be deleted, and the files are public.
  const admin = createServiceClient();
  const avatars = admin.storage.from("avatars");
  // Uploads are flat ("<uid>/<file>", enforced by storage policy). Remove a page at a time and
  // list again until the folder is empty.
  for (;;) {
    const { data: files, error: listError } = await avatars.list(user.id, { limit: 1000 });
    if (listError) return { error: "Could not delete your account. Try again or contact support." };
    if (!files.length) break;
    const { error: removeError } = await avatars.remove(files.map((f) => `${user.id}/${f.name}`));
    if (removeError) return { error: "Could not delete your account. Try again or contact support." };
  }
  // Comment redaction and B's cleanup run in triggers inside this delete, so they roll back with it.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "Could not delete your account. Try again or contact support." };
  await db.auth.signOut();
  redirect("/?account=deleted");
}
