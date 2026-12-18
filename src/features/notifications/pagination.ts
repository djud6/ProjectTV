import { z } from "zod";

export const pageSize = 50;
const cursor = z.tuple([z.string().datetime({ offset: true }), z.string().uuid()]);

export function olderFilter(value: string | string[] | undefined) {
  if (typeof value !== "string") return null;
  // Validate both fields before interpolating into PostgREST filter syntax.
  const parsed = cursor.safeParse(value.split("|"));
  if (!parsed.success) return null;
  const [time, id] = parsed.data;
  return `created_at.lt.${time},and(created_at.eq.${time},id.lt.${id})`;
}

export function olderLink(last: { created_at: string; id: string }) {
  return "/notifications?cursor=" + encodeURIComponent(last.created_at + "|" + last.id);
}
