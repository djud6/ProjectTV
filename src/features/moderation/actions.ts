"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { track } from "@/lib/analytics/track";
import { notifyComment } from "@/features/discussions/notify-comment";
import { reportInput, type ReportInput, type ReportResult } from "./report";
import { appealInput, blockInput, moderationInput } from "./schema";

export async function reportContent(input: ReportInput): Promise<ReportResult> {
  const parsed = reportInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  const p = parsed.data;
  const { error } = await db.from("reports").insert({ reporter_id: user.id, target_type: p.targetType, target_id: p.targetId, kind: p.kind, note: p.note });
  if (error) {
    if (error.code === "23505") return { ok: true };
    return { ok: false, error: error.message.includes("report_rate_limited") ? "rate_limited" : "failed" };
  }
  await track("report_created", { target_type: p.targetType, kind: p.kind });
  revalidatePath("/", "layout");
  return { ok: true };
}

async function changeBlock(userId: string, blocked: boolean) {
  if (!blockInput.safeParse(userId).success) return { ok: false };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.id === userId) return { ok: false };
  const { error } = blocked
    ? await db.from("blocks").upsert({ blocker_id: user.id, blocked_id: userId })
    : await db.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", userId);
  if (!error) revalidatePath("/", "layout");
  return { ok: !error };
}
export async function blockUser(userId: string) { return changeBlock(userId, true); }
export async function unblockUser(userId: string) { return changeBlock(userId, false); }
export async function requestAppeal(input: unknown) {
  const p = appealInput.safeParse(input);
  if (!p.success) return { ok: false };
  const db = await createClient();
  const { error } = await db.rpc("appeal_content", { p_type: p.data.targetType, p_id: p.data.targetId, p_note: p.data.note });
  if (!error) revalidatePath("/mod");
  return { ok: !error };
}
export async function moderateContent(input: unknown) {
  const p = moderationInput.safeParse(input);
  if (!p.success) return { ok: false };
  const db = await createClient();
  const { data: allowed } = await db.rpc("is_moderator");
  if (allowed !== true) return { ok: false };
  const v = p.data;
  const { error } = await db.rpc("moderate_content", { p_type: v.targetType, p_id: v.targetId, p_action: v.action, p_note: v.note, p_episode: v.episode ?? null, p_seconds: v.seconds ?? null, p_edition: v.edition ?? null, p_until: v.until ?? null });
  if (!error && v.targetType === "comment" && (v.action === "restore" || v.action === "reclassify")) {
    await notifyComment(v.targetId);
  }
  if (!error) revalidatePath("/", "layout");
  return { ok: !error };
}
