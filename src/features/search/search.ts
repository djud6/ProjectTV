import "server-only";
import { createClient } from "@/lib/supabase/server";
import { escapeLike, excerpt, orFilterSafe, type SearchHit } from "./query";

type Options = { includeComments: boolean; limit: number };

/**
 * Every lookup uses the viewer's RLS-scoped client, so SceneLock, blocking and reporter hides apply.
 * Episode titles only come from search_episode_titles, which applies the title gate. Never switch
 * this to the service client.
 */
export async function search(q: string, { includeComments, limit }: Options): Promise<SearchHit[]> {
  const db = await createClient();
  const like = `%${escapeLike(q)}%`;
  const orSafe = escapeLike(orFilterSafe(q));

  const [shows, codes, titles, comments] = await Promise.all([
    orSafe.length >= 2
      ? db.from("shows").select("id, slug, title").or(`title.ilike.%${orSafe}%,slug.ilike.%${orSafe}%`).limit(limit)
      : Promise.resolve({ data: [] }),
    db
      .from("episodes")
      .select("id, episode_order, display_code, show:shows(slug, title)")
      .ilike("display_code", like)
      .limit(limit),
    db.rpc("search_episode_titles", { p_query: q, p_limit: limit }),
    includeComments
      ? db
          .from("comments")
          .select("id, body, episode:episodes(episode_order, display_code, show:shows(slug, title))")
          .ilike("body", like)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(limit)
      : Promise.resolve({ data: [] }),
  ]);

  type ShowRef = { slug: string; title: string };
  const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
  const hits: SearchHit[] = [];

  for (const s of (shows.data ?? []) as { slug: string; title: string }[]) {
    hits.push({ kind: "show", href: `/shows/${s.slug}`, label: s.title });
  }

  const showSlugs = new Map<string, ShowRef>();
  const seenEpisodes = new Set<string>();
  for (const e of (codes.data ?? []) as unknown as { id: string; episode_order: number; display_code: string; show: ShowRef | ShowRef[] }[]) {
    const show = one(e.show);
    if (!show) continue;
    seenEpisodes.add(e.id);
    hits.push({ kind: "episode", href: `/shows/${show.slug}/e/${e.episode_order}`, label: e.display_code, showTitle: show.title });
  }

  const titleRows = (titles.data ?? []) as { episode_id: string; show_id: string; episode_order: number; display_code: string; title: string }[];
  if (titleRows.length > 0) {
    const { data: titleShows } = await db
      .from("shows")
      .select("id, slug, title")
      .in("id", [...new Set(titleRows.map((t) => t.show_id))]);
    for (const s of (titleShows ?? []) as { id: string; slug: string; title: string }[]) showSlugs.set(s.id, s);
  }
  for (const t of titleRows) {
    const show = showSlugs.get(t.show_id);
    if (!show || seenEpisodes.has(t.episode_id)) continue;
    hits.push({ kind: "episode", href: `/shows/${show.slug}/e/${t.episode_order}`, label: `${t.display_code}: ${t.title}`, showTitle: show.title });
  }

  type CommentHit = { id: string; body: string | null; episode: unknown };
  for (const c of (comments.data ?? []) as CommentHit[]) {
    const ep = one(c.episode as { episode_order: number; display_code: string; show: ShowRef | ShowRef[] } | null);
    const show = ep ? one(ep.show) : null;
    if (!ep || !show || !c.body) continue;
    hits.push({
      kind: "comment",
      href: `/shows/${show.slug}/e/${ep.episode_order}#c-${c.id}`,
      label: excerpt(c.body, q),
      context: `${show.title} ${ep.display_code}`,
    });
  }
  return hits;
}
