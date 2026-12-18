import "server-only";
import { canView, type SpoilerBoundary } from "@/lib/scenelock/visibility";
import { createServiceClient } from "@/lib/supabase/server";

export type NotificationKind = "reply" | "mention" | "moderation_outcome" | "event_reminder";
export type NotifyInput = {
  userId: string;
  kind: NotificationKind;
  /** IDs only. */
  payload: Readonly<{ targetId: string; actorId?: string }>;
  boundary: SpoilerBoundary;
};

export async function notify(input: NotifyInput): Promise<void> {
  try {
    const { userId, kind, payload, boundary } = input;
    if (!boundary.showId || boundary.episode === null) return;
    const db = createServiceClient();
    const { data, error } = await db.from("viewer_progress")
      .select("show_id,edition_id,episode_order,position_seconds,episode_completed")
      .eq("user_id", userId).eq("show_id", boundary.showId).maybeSingle();
    if (error || !canView(data ? {
      showId: data.show_id, editionId: data.edition_id, episode: data.episode_order,
      positionSeconds: data.position_seconds, episodeCompleted: data.episode_completed,
    } : null, boundary)) return;
    if (payload.actorId) {
      const blocked = await db.rpc("is_blocked_between", { a: userId, b: payload.actorId });
      if (blocked.error || blocked.data !== false) return;
    }
    await db.from("notifications").insert({
      user_id: userId, kind, target_id: payload.targetId, actor_id: payload.actorId ?? null,
      show_id: boundary.showId, spoiler_edition_id: boundary.editionId,
      spoiler_episode: boundary.episode, spoiler_seconds: boundary.seconds,
    });
  } catch {
    // Best-effort delivery must never fail the originating action.
  }
}
