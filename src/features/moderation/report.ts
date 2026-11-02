import { z } from "zod";
import { reportTargetTypes } from "./targets";

export const reportInput = z.object({
  targetType: z.enum(reportTargetTypes),
  targetId: z.string().min(1).max(100),
  kind: z.enum(["spoiler", "abuse", "spam", "other"]),
  note: z.string().trim().max(1000).optional(),
});

export type ReportInput = z.infer<typeof reportInput>;
export type ReportKind = ReportInput["kind"];

export type ReportResult =
  | { ok: true }
  | { ok: false; error: "unauthenticated" | "invalid_input" | "rate_limited" | "not_implemented" | "failed" };
