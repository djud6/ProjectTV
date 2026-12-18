import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui";
import { avatarUrl } from "@/features/accounts/avatar";
import { DeleteAccountForm } from "@/features/accounts/DeleteAccountForm";
import { ProfileSettingsForm } from "@/features/accounts/ProfileSettingsForm";

export const metadata: Metadata = { title: "Settings · SceneTalk", robots: { index: false } };

export default async function SettingsPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/sign-in?next=/settings");
  const { data: profile, error } = await db.from("profiles")
    .select("username, display_name, bio, avatar_url, is_private, onboarded_at").eq("id", user.id).single();
  if (error || !profile) return <main className="mx-auto max-w-xl p-6"><h1 className="text-2xl font-semibold">Settings are unavailable</h1><p>Please try again shortly.</p></main>;
  if (!profile.onboarded_at) redirect("/onboarding");
  return <main className="mx-auto max-w-xl space-y-6 p-6">
    <header className="flex items-center gap-4">
      <Avatar name={profile.display_name || profile.username} src={avatarUrl(profile.avatar_url)} />
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <Link className="text-sm underline" href={`/u/${profile.username}`}>View your profile</Link>
      </div>
    </header>
    <section aria-labelledby="profile-heading" className="space-y-4">
      <h2 id="profile-heading" className="text-xl font-semibold">Profile</h2>
      <ProfileSettingsForm displayName={profile.display_name ?? ""} bio={profile.bio ?? ""}
        isPrivate={profile.is_private} hasAvatar={Boolean(profile.avatar_url)} />
    </section>
    <section aria-labelledby="data-heading" className="space-y-2">
      <h2 id="data-heading" className="text-xl font-semibold">Your data</h2>
      <p>Download everything you&apos;ve added to SceneTalk as a JSON file.</p>
      <a className="ui-button ui-button-secondary" href="/api/account/export" download>Download my data</a>
    </section>
    <section aria-labelledby="delete-heading" className="space-y-2 rounded border border-red-500 p-4">
      <h2 id="delete-heading" className="text-xl font-semibold">Delete account</h2>
      <DeleteAccountForm username={profile.username} />
    </section>
  </main>;
}
