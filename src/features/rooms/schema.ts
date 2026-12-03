import { z } from "zod";

export const roomId = z.string().uuid();
export const chatInput = z.object({ eventId: roomId, body: z.string().trim().min(1).max(2000) });
export const acceptPositionInput = z.object({
 eventId: roomId,
 episode: z.number().int().min(1).max(2147483647),
 seconds: z.number().int().min(0).max(2147483647),
 editionId: roomId.nullable(),
});
export const hostInput = z.object({
 eventId: roomId,
 action: z.enum(["mute", "remove", "ban", "pause", "resume", "close", "position"]),
 userId: roomId.nullable().optional(),
 seconds: z.number().int().min(0).max(2147483647).optional(),
 episode: z.number().int().min(1).max(2147483647).optional(),
 editionId: roomId.nullable().optional(),
}).superRefine((p, ctx) => {
 if (["mute", "remove", "ban"].includes(p.action) && !p.userId)
  ctx.addIssue({ code: "custom", message: "Choose a participant", path: ["userId"] });
 if (p.action === "position" && (p.seconds === undefined || p.episode === undefined))
  ctx.addIssue({ code: "custom", message: "Enter episode and seconds", path: ["seconds"] });
});
