import { z } from "zod";

export const progressInput = z
  .object({
    showId: z.string().uuid(),
    editionId: z.string().uuid().nullable(),
    /** episode_order; 0 = not started. */
    episode: z.number().int().min(0),
    positionSeconds: z.number().int().min(0).default(0),
    episodeCompleted: z.boolean().default(false),
  })
  // "Not started" has no position, so normalise it rather than store contradictory rows.
  .transform((p) =>
    p.episode === 0 ? { ...p, positionSeconds: 0, episodeCompleted: false } : p,
  );

export type SetProgressInput = z.input<typeof progressInput>;

export type SetProgressResult =
  | { ok: true }
  | { ok: false; error: "unauthenticated" | "invalid_input" | "unknown_episode" | "failed" };
