import "server-only";
import type { SpoilerBoundary } from "@/lib/scenelock/visibility";

export type NotificationKind = "reply" | "mention" | "moderation_outcome" | "event_reminder";
export type NotifyInput = {
  userId: string;
  kind: NotificationKind;
  /** IDs only. Resolve display text through SceneLock when B5 implements delivery. */
  payload: Readonly<{ targetId: string; actorId?: string }>;
  boundary: SpoilerBoundary;
};

/** Contract stub: deliberately sends and stores nothing until B5 adds recipient checks. */
export async function notify(input: NotifyInput): Promise<void> {
  void input;
}
