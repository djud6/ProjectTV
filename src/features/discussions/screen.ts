// Rule-based spoiler screener (A4, first cut). Pure, so it is easy to test and to extend with the
// admin-managed spoiler term list later. Anything it can't clear is held for a moderator: unscreened
// or uncertain content is never published.

/** `terms` are admin-managed spoiler terms that become safe at this episode (spoiler_terms). */
export type ScreenEpisode = { order: number; code: string; seasonId: string | null; terms?: string[] };
export type ScreenVerdict =
  | { action: "publish" }
  | { action: "hold"; reason: string; referencedOrder: number | null };

// Words that usually point at the end of a season. Fine to mention once you're there.
const endgameWords = /\b(finale|reunion|winners?|wins|won(?!['’]t)|crowned|eliminated|dumped|walks? out|leaves? the villa)\b/i;

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Whole-word, case-insensitive, any run of whitespace between words ("Casa  Amor" still matches).
function termPattern(term: string) {
  const body = term.normalize("NFKC").trim().split(/\s+/).map(escape).join("\\s+");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, "iu");
}

/**
 * Episode orders the text appears to refer to. A bare number ("E4", "episode 4") means show-wide
 * order 4 or episode 4 of `contextSeasonId`, the season being discussed, since that is how fans talk.
 */
export function referencedOrders(
  text: string,
  episodes: ScreenEpisode[],
  contextSeasonId: string | null = null,
): number[] {
  const hits = new Set<number>();
  for (const e of episodes) {
    if (!e.code) continue; // a placeholder that only carries spoiler terms
    if (new RegExp(`(^|[^\\w])${escape(e.code)}(?![\\w])`, "i").test(text)) hits.add(e.order);
  }
  for (const m of text.matchAll(/\b(?:e|ep|episode)\.?\s*(\d{1,3})\b/gi)) {
    const n = Number(m[1]);
    for (const e of episodes) {
      const inSeason = contextSeasonId !== null && e.seasonId === contextSeasonId;
      if (e.order === n || (inSeason && new RegExp(`E${n}$`, "i").test(e.code))) hits.add(e.order);
    }
  }
  return [...hits].sort((a, b) => a - b);
}

/**
 * A reference we can't place is uncertain, so it is held: an "E99"/"episode 99" past the boundary
 * that matches no catalog episode, or an "S3E1"-style code that isn't in the catalog at all (e.g.
 * a season not entered yet).
 */
function unknownReferences(text: string, episodes: ScreenEpisode[], boundaryEpisode: number): string | null {
  for (const m of text.matchAll(/\bs\d{1,2}\s*e\d{1,3}\b/gi)) {
    const code = m[0].replace(/\s+/g, "").toLowerCase();
    if (!episodes.some((e) => e.code.replace(/\s+/g, "").toLowerCase() === code)) return m[0];
  }
  for (const m of text.matchAll(/\b(?:e|ep|episode)\.?\s*(\d{1,3})\b/gi)) {
    const n = Number(m[1]);
    if (n > boundaryEpisode && referencedOrders(m[0], episodes, null).length === 0
        && !episodes.some((e) => new RegExp(`E${n}$`, "i").test(e.code))) return m[0];
  }
  return null;
}

/**
 * `boundaryEpisode` is the comment's spoiler_episode after the DB has applied its floors.
 * A reference to anything later than that means the comment may spoil people at the boundary.
 * `contextSeasonId` overrides the season bare numbers are read in, for content that is about a
 * later episode than its boundary (an event for S2E1 is visible from the S1 finale).
 */
export function screenComment(
  text: string,
  boundaryEpisode: number,
  episodes: ScreenEpisode[],
  contextSeasonId?: string | null,
): ScreenVerdict {
  // Compatibility-normalize so "José" or full-width "Ｓ１Ｅ５" can't slip past a check.
  text = text.normalize("NFKC");
  // Fail closed: with no catalog there is nothing to check references against.
  if (!episodes.some((e) => e.code)) {
    return { action: "hold", reason: "no episode catalog to screen against", referencedOrder: null };
  }
  const unknown = unknownReferences(text, episodes, boundaryEpisode);
  if (unknown) return { action: "hold", reason: `mentions an episode not in the catalog (${unknown})`, referencedOrder: null };
  const season = contextSeasonId ?? episodes.find((e) => e.order === boundaryEpisode)?.seasonId ?? null;
  const later = referencedOrders(text, episodes, season).filter((o) => o > boundaryEpisode);
  if (later.length > 0) {
    const ref = later[later.length - 1];
    return { action: "hold", reason: `mentions a later episode (order ${ref})`, referencedOrder: ref };
  }
  for (const e of [...episodes].sort((a, b) => b.order - a.order)) {
    if (e.order <= boundaryEpisode) break;
    if (e.terms?.some((t) => termPattern(t).test(text))) {
      // The reason stays generic: it is stored for moderators, but never name the term itself.
      return { action: "hold", reason: `mentions a spoiler term (safe from order ${e.order})`, referencedOrder: e.order };
    }
  }
  const lastOrder = Math.max(0, ...episodes.map((e) => e.order));
  if (boundaryEpisode < lastOrder && endgameWords.test(text)) {
    return { action: "hold", reason: "possible spoiler wording", referencedOrder: null };
  }
  return { action: "publish" };
}
