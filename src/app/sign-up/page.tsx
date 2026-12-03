import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signUp } from "@/features/accounts/auth-actions";
import { safeNext } from "@/features/accounts/auth-schema";
import { AuthForm } from "@/features/accounts/AuthForm";
import { ProviderButtons } from "@/features/accounts/ProviderButtons";

export const metadata: Metadata = { title: "Create an account · SceneTalk" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(next);

  return (
    <div className="mx-auto max-w-sm space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <ProviderButtons next={next} />
      <AuthForm action={signUp} submitLabel="Create account" next={next} passwordAutoComplete="new-password" />
      <p className="text-sm">
        Already have an account?{" "}
        <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
