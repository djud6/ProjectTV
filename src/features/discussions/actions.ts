"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { track } from "@/lib/analytics/track";
import {
  createCommentInput,
  deleteCommentInput,
  editCommentInput,
  raiseBoundaryInput,
  type CommentResult,
  type CreateCommentInput,
} from "./schema";
import { screenComment } from "./screen";
import { loadScreenEpisodes } from "./screen-context";
import { notifyComment } from "./notify-comment";

/**
 * Runs the screener on a comment and sets its status. Uses the service client because status is
 * not client-writable; it only ever reads/writes this one row and its show's episodes and spoiler
 * terms, and nothing it loads is returned to the user.
 */
async function screenAndSetStatus(commentId: string): Promise<"published" | "quarantined" | null> {
  const admin = createServiceClient();
  const { data: c } = await admin
    .from("comments")
    .select("id, body, show_id, spoiler_episode, status")
    .eq("id", commentId)
    .maybeSingle();
  if (!c || c.status !== "pending" || c.body === null) return null;

  const episodes = (await loadScreenEpisodes(c.show_id))?.get(c.show_id);
  if (!episodes) return null;

  const verdict = screenComment(c.body, c.spoiler_episode, episodes);
  const status = verdict.action === "publish" ? "published" : "quarantined";
  // Only flip the exact version that was screened: an edit in between changes the body (and
  // re-pends it), so it won't match and stays pending for its own screening pass.
  const { data: updated, error } = await admin
    .from("comments")
    .update({ status })
    .eq("id", c.id)
    .eq("status", "pending")
    .eq("body", c.body)
    .select("id");
  if (error || !updated?.length) return null;
  if (verdict.action === "hold") {
    await admin.from("audit_events").insert({
      actor_id: null,
      action: "content.screen_hold",
      target_type: "comment",
      target_id: c.id,
      reason: verdict.reason,
    });
  }
  return status;
}

function isRateLimited(error: { hint?: string | null } | null) {
  return error?.hint === "rate_limited";
}

export async function createComment(input: CreateCommentInput): Promise<CommentResult> {
  const parsed = createCommentInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const p = parsed.data;

  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  // The DB trigger raises the boundary to at least this comment's position and its parent's.
  const { data, error } = await db
    .from("comments")
    .insert({
      author_id: user.id,
      episode_id: p.episodeId,
      parent_id: p.parentId,
      body: p.body,
      scene_seconds: p.sceneSeconds,
      spoiler_edition_id: p.editionId,
      spoiler_episode: p.spoilersUpTo ?? 0,
      // A raised boundary is whole-episode; the anchor's seconds belong to this episode only.
      spoiler_seconds: p.spoilersUpTo ? null : p.sceneSeconds,
    })
    .select("id")
    .single();
  if (isRateLimited(error)) return { ok: false, error: "rate_limited" };
  if (error || !data) return { ok: false, error: error?.code === "22023" ? "not_found" : "failed" };

  const status = (await screenAndSetStatus(data.id)) ?? "pending";
  if (status === "published") await notifyComment(data.id);
  await track("comment_created", { status });
  revalidatePath("/shows", "layout");
  return { ok: true, id: data.id, status };
}

export async function editComment(input: { commentId: string; body: string }): Promise<CommentResult> {
  const parsed = editCommentInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  // The trigger sends an edited comment back to 'pending' until it is re-screened.
  const { data, error } = await db
    .from("comments")
    .update({ body: parsed.data.body })
    .eq("id", parsed.data.commentId)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: "failed" };
  if (!data) return { ok: false, error: "not_found" };

  const status = (await screenAndSetStatus(data.id)) ?? "pending";
  revalidatePath("/shows", "layout");
  return { ok: true, id: data.id, status };
}

export async function raiseCommentBoundary(input: {
  commentId: string;
  spoilersUpTo: number;
}): Promise<CommentResult> {
  const parsed = raiseBoundaryInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  // Whole-episode at the new boundary; the trigger refuses to lower it.
  const { data, error } = await db
    .from("comments")
    .update({ spoiler_episode: parsed.data.spoilersUpTo, spoiler_seconds: null })
    .eq("id", parsed.data.commentId)
    .select("id, status")
    .maybeSingle();
  if (error) return { ok: false, error: "failed" };
  if (!data) return { ok: false, error: "not_found" };
  revalidatePath("/shows", "layout");
  return { ok: true, id: data.id, status: data.status };
}

export async function deleteComment(input: { commentId: string }): Promise<CommentResult> {
  const parsed = deleteCommentInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  // Soft delete: the trigger clears the body and keeps the row for thread structure.
  const { data, error } = await db
    .from("comments")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", parsed.data.commentId)
    .select("id, status")
    .maybeSingle();
  if (error) return { ok: false, error: "failed" };
  if (!data) return { ok: false, error: "not_found" };
  revalidatePath("/shows", "layout");
  return { ok: true, id: data.id, status: data.status };
}
