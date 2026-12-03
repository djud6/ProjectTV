import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signIn } from "@/features/accounts/auth-actions";
import { safeNext } from "@/features/accounts/auth-schema";
import { AuthForm } from "@/features/accounts/AuthForm";
import { ProviderButtons } from "@/features/accounts/ProviderButtons";

export const metadata: Metadata = { title: "Sign in · SceneTalk" };

const errors: Record<string, string> = {
  callback: "That sign-in link didn't work or has expired. Please try again.",
  provider: "That sign-in option isn't available right now.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(next);

  return (
    <div className="mx-auto max-w-sm space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      {error && errors[error] && (
        <p role="alert" className="text-sm text-red-600">
          {errors[error]}
        </p>
      )}
      <ProviderButtons next={next} />
      <AuthForm action={signIn} submitLabel="Sign in" next={next} passwordAutoComplete="current-password" />
      <p className="text-sm">
        New here?{" "}
        <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className="underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
