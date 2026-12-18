// Loads what the screener needs: episodes (paged past PostgREST's row cap) plus the moderator-only
// spoiler terms attached to the episode they become safe at. Uses the service client because terms
// are spoilers themselves; nothing loaded here is ever returned to a user. Server-only via server.ts.
import { createServiceClient } from "@/lib/supabase/server";
import type { ScreenEpisode } from "./screen";

const page = 1000;

async function all<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += page) {
    const { data, error } = await fetchPage(from, from + page - 1);
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < page) return rows;
  }
}

/** Episodes per show, each with its spoiler terms; null if anything failed to load (fail closed). */
export async function loadScreenEpisodes(showId?: string): Promise<Map<string, ScreenEpisode[]> | null> {
  const admin = createServiceClient();
  const episodes = await all<{ id: string; show_id: string; episode_order: number; display_code: string; season_id: string | null }>((from, to) => {
    const q = admin.from("episodes").select("id, show_id, episode_order, display_code, season_id").order("id").range(from, to);
    return showId ? q.eq("show_id", showId) : q;
  });
  const terms = await all<{ id: string; show_id: string; safe_from_order: number; term: string }>((from, to) => {
    const q = admin.from("spoiler_terms").select("id, show_id, safe_from_order, term").order("id").range(from, to);
    return showId ? q.eq("show_id", showId) : q;
  });
  if (!episodes || !terms) return null;

  const byShow = new Map<string, ScreenEpisode[]>();
  for (const e of episodes) {
    byShow.set(e.show_id, [...(byShow.get(e.show_id) ?? []), { order: e.episode_order, code: e.display_code, seasonId: e.season_id, terms: [] }]);
  }
  for (const t of terms) {
    const list = byShow.get(t.show_id) ?? [];
    // A term safe from an order with no episode yet (catalog incomplete) still has to be screened.
    let ep = list.find((e) => e.order === t.safe_from_order);
    if (!ep) {
      ep = { order: t.safe_from_order, code: "", seasonId: null, terms: [] };
      list.push(ep);
      byShow.set(t.show_id, list);
    }
    ep.terms!.push(t.term);
  }
  return byShow;
}
