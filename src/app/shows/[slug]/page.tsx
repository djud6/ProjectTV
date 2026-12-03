import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgressEditor } from "@/features/progress/ProgressEditor";
import { createClient } from "@/lib/supabase/server";
import { buildSeasons, type EpisodeRow, type SeasonRow, type VisibleTitle } from "@/features/catalog/show-view";

type Params = { params: Promise<{ slug: string }> };

async function loadShow(slug: string) {
  const db = await createClient();
  // List columns explicitly: episodes.title is not granted to API roles (it can be a spoiler).
  const { data } = await db
    .from("shows")
    .select(
      "id, slug, title, description, source, seasons(id, season_number, title), episodes(id, season_id, episode_order, display_code, runtime_seconds)",
    )
    .eq("slug", slug)
    .maybeSingle();
  return { db, show: data };
}

// Show-level metadata only: never episode titles or progress-dependent text.
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { show } = await loadShow((await params).slug);
  if (!show) return { title: "Show not found · SceneTalk" };
  // Show-level description only; it is catalog text, not progress-dependent.
  return {
    title: `${show.title} · SceneTalk`,
    openGraph: { title: show.title, description: show.description ?? "Spoiler-safe discussion on SceneTalk." },
  };
}

export default async function ShowPage({ params }: Params) {
  const { db, show } = await loadShow((await params).slug);
  if (!show) notFound();

  const [{ data: titles }, { data: { user } }] = await Promise.all([
    db.rpc("visible_episode_titles", { p_show_id: show.id }),
    db.auth.getUser(),
  ]);
  const seasons = buildSeasons(
    (show.seasons ?? []) as SeasonRow[],
    (show.episodes ?? []) as EpisodeRow[],
    (titles ?? []) as VisibleTitle[],
  );
  const [{ data: editions }, { data: progress }] = await Promise.all([
    db.from("editions").select("id, name, is_default").eq("show_id", show.id),
    user ? db.from("viewer_progress").select("edition_id, episode_order, position_seconds, episode_completed").eq("user_id", user.id).eq("show_id", show.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">{show.title}</h1>
        {show.description && <p>{show.description}</p>}
        {!user && (
          <p className="text-sm">
            <Link href={`/sign-in?next=${encodeURIComponent(`/shows/${show.slug}`)}`} className="underline">
              Sign in
            </Link>{" "}
            and set your progress to unlock episode titles and discussion.
          </p>
        )}
      </header>

      {user && <ProgressEditor showId={show.id} editions={editions ?? []} episodes={[...(show.episodes ?? [])].sort((a, b) => a.episode_order - b.episode_order)} saved={{ editionId: progress?.edition_id ?? null, episode: progress?.episode_order ?? 0, positionSeconds: progress?.position_seconds ?? 0, episodeCompleted: progress?.episode_completed ?? false }} />}

      {seasons.map((season) => (
        <section key={season.key} aria-labelledby={`season-${season.key}`} className="space-y-2">
          <h2 id={`season-${season.key}`} className="text-xl font-medium">
            {season.label}
          </h2>
          <ol className="divide-y rounded-lg border">
            {season.episodes.map((e) => (
              <li key={e.id} className="flex items-baseline justify-between gap-4 p-3">
                <Link href={`/shows/${show.slug}/e/${e.order}`} className="hover:underline">
                  <span className="font-mono text-sm">{e.code}</span>{" "}
                  {e.title ?? <span className="text-sm opacity-60">Title hidden until you get here</span>}
                </Link>
                {e.runtimeMinutes && <span className="text-sm opacity-60">{e.runtimeMinutes} min</span>}
              </li>
            ))}
          </ol>
        </section>
      ))}

      <p className="text-xs opacity-60">Catalog source: {show.source}</p>
    </div>
  );
}
