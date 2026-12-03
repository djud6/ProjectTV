import { z } from "zod";

const text = z.string().trim().min(1).max(2000);
const id = z.string().uuid();
const base = { id: id.optional(), source: text };
export const catalogRecord = z.discriminatedUnion("type", [
  z.object({ type: z.literal("shows"), ...base, slug: z.string().regex(/^[a-z0-9-]+$/).max(200), title: text, kind: z.enum(["series", "movie"]), description: z.string().max(10000).nullable() }).strict(),
  z.object({ type: z.literal("editions"), ...base, show_id: id, name: text, is_default: z.boolean() }).strict(),
  z.object({ type: z.literal("seasons"), ...base, show_id: id, season_number: z.number().int().min(0), title: text.nullable() }).strict(),
  z.object({ type: z.literal("episodes"), ...base, show_id: id, season_id: id.nullable(), episode_order: z.number().int().min(1), display_code: z.string().regex(/^S\d+E\d+$|^E\d+$/), title: text.nullable().optional(), runtime_seconds: z.number().int().positive().nullable(), air_date: z.string().date().nullable() }).strict(),
]);
export const catalogImport = z.array(catalogRecord).min(1).max(1000);
export const creatorInput = z.object({ userId: id }).strict();
