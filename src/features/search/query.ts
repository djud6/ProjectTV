import { z } from "zod";

export const searchQuery = z.string().trim().min(2).max(100);

/** Escapes LIKE wildcards so user input matches literally in `.ilike()` filters. */
export function escapeLike(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * PostgREST `or=` filters are comma/paren separated, so strip those rather than let input change
 * the filter's structure. Only used for show title/slug search.
 */
export function orFilterSafe(q: string): string {
  return q.replace(/[,()"]/g, " ").trim();
}

export type SearchHit =
  | { kind: "show"; href: string; label: string }
  | { kind: "episode"; href: string; label: string; showTitle: string }
  | { kind: "comment"; href: string; label: string; context: string };

/** Short excerpt around the first match; comments here already passed RLS for this viewer. */
export function excerpt(text: string, q: string, radius = 60): string {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0 || text.length <= radius * 2) return text.slice(0, radius * 2);
  const start = Math.max(0, i - radius);
  const end = Math.min(text.length, i + q.length + radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}
