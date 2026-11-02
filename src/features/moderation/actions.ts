"use server";

import { reportInput, type ReportInput, type ReportResult } from "./report";

/**
 * Contract §5. The signature is stable; the `reports` table and backend land in A5. Until then it
 * validates input and returns `not_implemented`, so callers can wire up <ReportButton> now.
 */
export async function reportContent(input: ReportInput): Promise<ReportResult> {
  if (!reportInput.safeParse(input).success) return { ok: false, error: "invalid_input" };
  return { ok: false, error: "not_implemented" };
}
