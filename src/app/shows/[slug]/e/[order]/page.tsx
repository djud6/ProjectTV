import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Composer } from "@/features/discussions/Composer";
import { formatTimestamp } from "@/features/discussions/schema";
import { buildThreads, type CommentRow, type ThreadNode, type ThreadSort } from "@/features/discussions/thread";
import { ReportButton } from "@/features/moderation/ReportButton";
import { EpisodePolls } from "@/features/polls/EpisodePolls";

type Props = {
  params: Promise<{ slug: string; order: string }>;
  searchParams: Promise<{ sort?: string }>;
};

async function loadEpisode(slug: string, orderRaw: string) {
  const order = Number(orderRaw);
  if (!Number.isInteger(order) || order < 1) return null;
  const db = await createClient();
  const { data: show } = await db
    .from("shows")
    .select("id, slug, title, editions(id, is_default), episodes(id, episode_order, display_code)")
    .eq("slug", slug)
    .maybeSingle();
  const episode = show?.episodes?.find((e: { episode_order: number }) => e.episode_order === order);
  return show && episode ? { db, show, episode } : null;
}

// Episode code only: no title, no comment text.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, order } = await params;
  const found = await loadEpisode(slug, order);
  if (!found) return { title: "SceneTalk" };
  const title = `${found.show.title} ${found.episode.display_code} discussion · SceneTalk`;
  return { title, openGraph: { title, description: "Spoiler-safe episode discussion on SceneTalk." } };
}

export default async function EpisodeDiscussionPage({ params, searchParams }: Props) {
  const { slug, order } = await params;
  const sort: ThreadSort = (await searchParams).sort === "newest" ? "newest" : "scene";
  const found = await loadEpisode(slug, order);
  if (!found) notFound();
  const { db, show, episode } = found;

  const {
    data: { user },
  } = await db.auth.getUser();
  const [{ data: rows }, { data: progress }, { data: titles }] = await Promise.all([
    // RLS (contract §1) returns only comments this viewer may see. Never use the service client here.
    db
      .from("comments")
      .select(
        "id, parent_id, author_id, body, scene_seconds, spoiler_episode, status, edited_at, deleted_at, created_at, author:profiles!comments_author_id_fkey(username)",
      )
      .eq("episode_id", episode.id)
      .order("created_at"),
    user
      ? db.from("viewer_progress").select("edition_id, episode_order").eq("show_id", show.id).maybeSingle()
      : Promise.resolve({ data: null }),
    db.rpc("visible_episode_titles", { p_show_id: show.id }),
  ]);

  const title = (titles ?? []).find((t: { episode_id: string }) => t.episode_id === episode.id)?.title;
  const reached = progress !== null && progress.episode_order >= episode.episode_order;
  const editionId =
    progress?.edition_id ?? show.editions?.find((e: { is_default: boolean }) => e.is_default)?.id ?? null;
  const laterEpisodes = (show.episodes ?? [])
    .filter((e: { episode_order: number }) => e.episode_order > episode.episode_order)
    .sort((a: { episode_order: number }, b: { episode_order: number }) => a.episode_order - b.episode_order)
    .map((e: { episode_order: number; display_code: string }) => ({ order: e.episode_order, code: e.display_code }));
  // Until db:types runs, the many-to-one author embed is inferred as an array.
  const threads = buildThreads((rows ?? []) as unknown as CommentRow[], sort);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <header className="space-y-1">
        <p className="text-sm">
          <Link href={`/shows/${show.slug}`} className="underline">
            {show.title}
          </Link>
        </p>
        <h1 className="text-2xl font-semibold">
          {episode.display_code}
          {title && <span className="font-normal">: {title}</span>}
        </h1>
      </header>

      {!user ? (
        <p>
          <Link href={`/sign-in?next=${encodeURIComponent(`/shows/${show.slug}/e/${episode.episode_order}`)}`} className="underline">
            Sign in
          </Link>{" "}
          and set your progress to join this discussion.
        </p>
      ) : !reached ? (
        <p>You haven&apos;t reached this episode yet, so its discussion stays locked. Update your progress when you get here.</p>
      ) : (
        <Composer episodeId={episode.id} editionId={editionId} laterEpisodes={laterEpisodes} />
      )}

      {user && <EpisodePolls episodeId={episode.id} />}

      <nav aria-label="Sort comments" className="flex gap-3 text-sm">
        <Link href="?sort=scene" aria-current={sort === "scene" ? "page" : undefined} className="underline">
          Time in episode
        </Link>
        <Link href="?sort=newest" aria-current={sort === "newest" ? "page" : undefined} className="underline">
          Newest
        </Link>
      </nav>

      {threads.length === 0 ? (
        <p className="opacity-70">No comments you can see yet.</p>
      ) : (
        <ul className="space-y-4">
          {threads.map((t) => (
            <CommentItem
              key={t.id}
              node={t}
              viewerId={user?.id ?? null}
              canReply={reached}
              episodeId={episode.id}
              editionId={editionId}
              laterEpisodes={laterEpisodes}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function CommentItem({
  node,
  viewerId,
  canReply,
  episodeId,
  editionId,
  laterEpisodes,
}: {
  node: ThreadNode;
  viewerId: string | null;
  canReply: boolean;
  episodeId: string;
  editionId: string | null;
  laterEpisodes: { order: number; code: string }[];
}) {
  const own = viewerId !== null && node.author_id === viewerId;
  return (
    <li id={`c-${node.id}`} className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-baseline gap-2 text-sm">
        <span className="font-medium">{node.author?.username ?? "deleted user"}</span>
        {node.scene_seconds !== null && <span className="font-mono opacity-70">at {formatTimestamp(node.scene_seconds)}</span>}
        {node.edited_at && <span className="opacity-60">edited</span>}
        {own && node.status !== "published" && <span className="opacity-60">({node.status}: only you can see this)</span>}
      </div>
      {/* React escapes text; user content is never rendered as HTML. */}
      <p className="whitespace-pre-wrap">{node.deleted_at ? <em className="opacity-60">deleted</em> : node.body}</p>
      {viewerId && !own && !node.deleted_at && <ReportButton targetType="comment" targetId={node.id} />}
      {node.replies.length > 0 && (
        <ul className="space-y-2 border-l pl-3">
          {node.replies.map((r) => (
            <CommentItem
              key={r.id}
              node={r}
              viewerId={viewerId}
              canReply={canReply}
              episodeId={episodeId}
              editionId={editionId}
              laterEpisodes={laterEpisodes}
            />
          ))}
        </ul>
      )}
      {canReply && node.parent_id === null && !node.deleted_at && (
        <details>
          <summary className="cursor-pointer text-sm underline">Reply</summary>
          <Composer episodeId={episodeId} editionId={editionId} parentId={node.id} laterEpisodes={laterEpisodes} />
        </details>
      )}
    </li>
  );
}
