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
  const { data: profile, error: profileError } = await db.from("profiles").select("username, avatar_url").eq("id", user.id).single();
  if (profileError) return { error: "Could not load your account. Try again." };
  if (profile.username.toLowerCase() !== parsed.data.confirmUsername.toLowerCase()) {
    return { error: "That doesn't match your username." };
  }

  // Service role only after the signed-in user has been confirmed above; it targets their id alone.
  const admin = createServiceClient();
  const { error: prepError } = await admin.rpc("prepare_account_deletion", { p_user: user.id });
  if (prepError) return { error: "Could not delete your account. Try again or contact support." };
  if (profile.avatar_url) await admin.storage.from("avatars").remove([profile.avatar_url]);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "Could not delete your account. Try again or contact support." };
  await db.auth.signOut();
  redirect("/?account=deleted");
}
