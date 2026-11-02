import { z } from "zod";
import { reportTargetTypes } from "./targets";
export const blockInput = z.string().uuid();
export const appealInput = z.object({ targetType: z.enum(reportTargetTypes), targetId: z.string().uuid(), note: z.string().trim().min(1).max(1000) });
export const moderationInput = appealInput.extend({
  action: z.enum(["hide", "remove", "restore", "reclassify", "warn", "suspend"]),
  episode: z.number().int().min(0).optional(), seconds: z.number().int().min(0).nullable().optional(),
  edition: z.string().uuid().nullable().optional(), until: z.string().datetime().optional(),
}).superRefine((value, ctx) => {
  if (value.action === "reclassify" && value.episode === undefined) ctx.addIssue({ code: "custom", message: "Boundary required" });
  if (value.action === "suspend" && (!value.until || Date.parse(value.until) <= Date.now())) ctx.addIssue({ code: "custom", message: "Future suspension required" });
});
