import { z } from "zod";

const body = z.string().trim().min(1, "Write something first.").max(5000);

export const createCommentInput = z.object({
  episodeId: z.string().uuid(),
  body,
  parentId: z.string().uuid().nullable().default(null),
  /** "at 23:10" anchor; needs an edition because timestamps differ between cuts. */
  sceneSeconds: z.number().int().min(0).max(6 * 60 * 60).nullable().default(null),
  editionId: z.string().uuid().nullable().default(null),
  /** Author says "contains spoilers up to E7" (episode_order). Can only raise the boundary. */
  spoilersUpTo: z.number().int().min(1).nullable().default(null),
});
export type CreateCommentInput = z.input<typeof createCommentInput>;

export const editCommentInput = z.object({ commentId: z.string().uuid(), body });
export const raiseBoundaryInput = z.object({
  commentId: z.string().uuid(),
  spoilersUpTo: z.number().int().min(1),
});
export const deleteCommentInput = z.object({ commentId: z.string().uuid() });

export type CommentResult =
  | { ok: true; id: string; status: "published" | "pending" | "quarantined" }
  | { ok: false; error: "unauthenticated" | "invalid_input" | "rate_limited" | "not_found" | "failed" };

/** "23:10" or "1:02:03" → seconds. Empty → null. Invalid → undefined. */
export function parseTimestamp(raw: string): number | null | undefined {
  const t = raw.trim();
  if (t === "") return null;
  if (!/^\d{1,2}(:\d{2}){1,2}$/.test(t)) return undefined;
  const parts = t.split(":").map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return undefined;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function formatTimestamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
