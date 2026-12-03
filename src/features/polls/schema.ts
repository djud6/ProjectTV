import { z } from "zod";
export const pollId = z.string().uuid();
export const pollScope = z.object({ episodeId: pollId.nullable(), eventId: pollId.nullable() })
 .refine(p => (p.episodeId === null) !== (p.eventId === null), "Choose one poll scope.");
export const pollInput = z.object({
 episodeId: pollId.nullable(), eventId: pollId.nullable(),
 title: z.string().trim().min(1).max(200),
 options: z.array(z.object({ label: z.string().trim().min(1).max(100), episode: z.number().int().min(1).max(10000) })).min(2).max(6),
}).refine(p => (p.episodeId === null) !== (p.eventId === null), "Choose one poll scope.");
export const voteInput = z.object({ pollId, optionId: pollId });
