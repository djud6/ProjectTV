export type SeasonRow = { id: string; season_number: number; title: string | null };
export type EpisodeRow = {
  id: string;
  season_id: string | null;
  episode_order: number;
  display_code: string;
  runtime_seconds: number | null;
};
export type VisibleTitle = { episode_id: string; title: string };

export type EpisodeView = {
  id: string;
  order: number;
  code: string;
  /** null when the title is locked for this viewer, or unknown. */
  title: string | null;
  runtimeMinutes: number | null;
};
export type SeasonView = { key: string; label: string; episodes: EpisodeView[] };

/**
 * Groups episodes by season in `episode_order`. Titles come only from `visible_episode_titles`,
 * which already applies the viewer's progress, so nothing here can reveal a locked title.
 */
export function buildSeasons(
  seasons: SeasonRow[],
  episodes: EpisodeRow[],
  titles: VisibleTitle[],
): SeasonView[] {
  const titleById = new Map(titles.map((t) => [t.episode_id, t.title]));
  const sorted = [...episodes].sort((a, b) => a.episode_order - b.episode_order);
  const groups = new Map<string, SeasonView>();

  for (const s of [...seasons].sort((a, b) => a.season_number - b.season_number)) {
    groups.set(s.id, { key: s.id, label: s.title ?? `Season ${s.season_number}`, episodes: [] });
  }
  for (const e of sorted) {
    const key = e.season_id && groups.has(e.season_id) ? e.season_id : "other";
    if (!groups.has(key)) groups.set(key, { key, label: "Specials", episodes: [] });
    groups.get(key)!.episodes.push({
      id: e.id,
      order: e.episode_order,
      code: e.display_code,
      title: titleById.get(e.id) ?? null,
      runtimeMinutes: e.runtime_seconds ? Math.round(e.runtime_seconds / 60) : null,
    });
  }
  return [...groups.values()].filter((g) => g.episodes.length > 0);
}
