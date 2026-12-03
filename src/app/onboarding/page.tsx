import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "@/features/accounts/OnboardingForm";
import type { OnboardingShow } from "@/features/accounts/onboarding-schema";

export default async function OnboardingPage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return <main className="mx-auto max-w-xl p-6"><h1 className="text-2xl font-semibold">Sign in to set up SceneTalk</h1><p>You need a signed-in account to save your favourites and progress.</p><Link className="underline" href="/">Back to SceneTalk</Link></main>;
  const [profile, catalog, favourites, progress] = await Promise.all([
    db.from("profiles").select("username,onboarded_at").eq("id", user.id).single(),
    db.from("shows").select("id,title,editions(id,name,is_default),episodes(episode_order,display_code)").order("title"),
    db.from("favourite_shows").select("show_id").eq("user_id", user.id),
    db.from("viewer_progress").select("show_id,edition_id,episode_order,position_seconds,episode_completed").eq("user_id", user.id),
  ]);
  if (profile.data?.onboarded_at) redirect("/");
  if (profile.error || catalog.error || favourites.error || progress.error) {
    return <main className="mx-auto max-w-xl p-6"><h1 className="text-2xl font-semibold">Setup is unavailable</h1><p>Please try again shortly.</p></main>;
  }
  return <main className="mx-auto max-w-xl space-y-6 p-6">
    <h1 className="text-3xl font-semibold">Make SceneTalk yours</h1>
    <p>Pick your favourites and tell us how far you have watched. SceneLock keeps later discussions locked.</p>
    <OnboardingForm username={profile.data.username} shows={(catalog.data ?? []) as OnboardingShow[]}
      favourites={(favourites.data ?? []).map((row) => row.show_id)}
      progress={(progress.data ?? []).map((row) => ({ showId: row.show_id, editionId: row.edition_id, episode: row.episode_order, positionSeconds: row.position_seconds, episodeCompleted: row.episode_completed }))} />
  </main>;
}
