import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Avatar, Badge } from "@/components/ui";
import { avatarUrl } from "@/features/accounts/avatar";
import { BlockButton } from "@/features/moderation/BlockButton";
import { ReportButton } from "@/features/moderation/ReportButton";
import { FollowButton } from "@/features/social";

type Props = { params: Promise<{ username: string }> };

type ActivityComment = {
  id: string;
  body: string | null;
  created_at: string;
  episode: { display_code: string; show: { title: string } | { title: string }[] } | { display_code: string; show: { title: string } | { title: string }[] }[] | null;
};

const one = <T,>(value: T | T[] | null | undefined) => (Array.isArray(value) ? value[0] : value) ?? undefined;

async function loadProfile(username: string) {
  const byId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(username);
  if (!byId && !/^[A-Za-z0-9_]{3,30}$/.test(username)) return { db: await createClient(), profile: null };
  const db = await createClient();
  // RLS hides profiles the viewer reported; a missing and a hidden profile look the same.
  const { data } = await db.from("profiles")
    .select("id, username, display_name, bio, avatar_url, is_private, role, created_at")
    .eq(byId ? "id" : "username", username).maybeSingle();
  return { db, profile: data };
}

export const metadata: Metadata = {
  title: "Profile · SceneTalk",
  openGraph: { title: "Profile on SceneTalk", description: "Spoiler-safe discussion on SceneTalk." },
  robots: { index: false },
};

function Unavailable() {
  return <main className="mx-auto max-w-xl space-y-2 p-6">
    <h1 className="text-2xl font-semibold">This profile isn&apos;t available</h1>
    <p>The username may be wrong, or the profile may be unavailable to you.</p>
  </main>;
}

export default async function ProfilePage({ params }: Props) {
  const { db, profile } = await loadProfile((await params).username);
  if (!profile) return <Unavailable />;
  const { data: { user } } = await db.auth.getUser();
  const isSelf = user?.id === profile.id;
  if (user && !isSelf) {
    const { data: blocked, error } = await db.rpc("is_blocked_between", { a: user.id, b: profile.id });
    if (error || blocked == null) return <Unavailable />;
    if (blocked) {
      // Only the viewer who created a block needs the unblock control.
      const { data: ownBlock } = await db.from("blocks").select("blocked_id")
        .eq("blocker_id", user.id).eq("blocked_id", profile.id).maybeSingle();
      if (!ownBlock) return <Unavailable />;
      return <main className="mx-auto max-w-xl space-y-4 p-6">
        <h1 className="text-2xl font-semibold">This profile isn&apos;t available</h1>
        <p>You blocked this profile.</p>
        <BlockButton userId={profile.id} />
      </main>;
    }
  }

  // Signed-out visitors see the card only; activity needs an account (and SceneLock progress).
  const { data: activityVisible } = user
    ? await db.rpc("profile_activity_visible", { p_user: profile.id })
    : { data: false };
  let favourites: { data: { show_id: string; slug: string; title: string }[] | null } = { data: [] };
  let comments: { data: unknown[] | null } = { data: [] };
  if (activityVisible) {
    [favourites, comments] = await Promise.all([
      db.rpc("profile_favourite_shows", { p_user: profile.id }),
      // The RLS-scoped client applies SceneLock, status, hides and blocks to every row.
      db.from("comments")
        .select("id, body, created_at, episode:episodes(display_code, show:shows(title))")
        .eq("author_id", profile.id).eq("status", "published").is("deleted_at", null)
        .order("created_at", { ascending: false }).limit(10),
    ]);
  }
  const name = profile.display_name || profile.username;

  return <main className="mx-auto max-w-2xl space-y-8 p-6">
    <header className="flex flex-wrap items-start gap-4">
      <Avatar name={name} src={avatarUrl(profile.avatar_url)} className="h-20 w-20 text-2xl" />
      <div className="min-w-0 flex-1 space-y-1">
        <h1 className="text-2xl font-semibold break-words">{name}</h1>
        <p className="text-sm">@{profile.username}
          {profile.role !== "user" && <Badge className="ml-2">{profile.role}</Badge>}
          {profile.is_private && <Badge className="ml-2">Private</Badge>}
        </p>
        <p className="text-sm">Joined {new Date(profile.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {isSelf && <Link className="ui-button ui-button-secondary" href="/settings">Edit profile</Link>}
        {user && !isSelf && <><FollowButton userId={profile.id} /><BlockButton userId={profile.id} /><ReportButton targetType="profile" targetId={profile.id} /></>}
      </div>
    </header>
    {profile.bio && <p className="whitespace-pre-line break-words">{profile.bio}</p>}

    {!activityVisible ? (
      <p className="rounded border p-4 text-sm">
        {!user ? <><Link className="underline" href={`/sign-in?next=/u/${profile.id}`}>Sign in</Link> to see favourites and recent comments.</>
          : "This profile is private. Only approved followers see their favourites and recent comments."}
      </p>
    ) : <>
      <section aria-labelledby="fav-heading" className="space-y-2">
        <h2 id="fav-heading" className="text-xl font-semibold">Favourite shows</h2>
        {(favourites.data ?? []).length === 0 ? <p className="text-sm">No favourites yet.</p> : (
          <ul className="flex flex-wrap gap-2">
            {(favourites.data ?? []).map((show) => <li key={show.show_id}><Link className="underline" href={`/shows/${show.slug}`}>{show.title}</Link></li>)}
          </ul>
        )}
      </section>
      <section aria-labelledby="comments-heading" className="space-y-2">
        <h2 id="comments-heading" className="text-xl font-semibold">Recent comments</h2>
        <p className="text-sm">Only comments up to your progress are shown.</p>
        {(comments.data ?? []).length === 0 ? <p className="text-sm">Nothing to show yet.</p> : (
          <ul className="space-y-3">
            {((comments.data ?? []) as ActivityComment[]).map((c) => {
              const ep = one(c.episode);
              const show = one(ep?.show);
              return <li key={c.id} className="rounded border p-3">
                <p className="text-sm">{show?.title} · {ep?.display_code}</p>
                <p className="line-clamp-3 whitespace-pre-line break-words">{c.body}</p>
                <Link className="text-sm underline" href={`/comments/${c.id}`}>View in thread</Link>
              </li>;
            })}
          </ul>
        )}
      </section>
    </>}
  </main>;
}
