"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { track } from "@/lib/analytics/track";
import { credentials, enabledProviders, safeNext, type AuthFormState } from "./auth-schema";

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return h.get("origin") ?? `http://${h.get("host")}`;
}

export async function signIn(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Enter your email and a password of at least 8 characters." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // One message for every failure, so the form can't be used to probe which emails exist.
  if (error) return { error: "That email and password don't match." };

  revalidatePath("/", "layout");
  redirect(safeNext(form.get("next")?.toString()));
}

export async function signUp(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Enter a valid email and a password of 8–72 characters." };
  // Honeypot filled: answer like a real sign-up so the bot learns nothing, but create no account.
  if (form.get("website")) return { message: "Check your email for a link to finish signing up." };

  const supabase = await createClient();
  const next = safeNext(form.get("next")?.toString());
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: "We couldn't create that account. Try again, or sign in instead." };

  // With email confirmation on there is no session yet; the callback route finishes sign-up.
  if (!data.session) return { message: "Check your email for a link to finish signing up." };

  await track("signup", { method: "password" });
  revalidatePath("/", "layout");
  redirect(next);
}

export async function signInWithProvider(form: FormData): Promise<void> {
  const provider = enabledProviders().find((p) => p === form.get("provider"));
  if (!provider) redirect("/sign-in?error=provider");

  const supabase = await createClient();
  const next = safeNext(form.get("next")?.toString());
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/sign-in?error=provider");
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
