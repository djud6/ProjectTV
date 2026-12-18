import "server-only";
import { notify } from "@/features/notifications/notify";
import { createServiceClient } from "@/lib/supabase/server";

export async function notifyComment(commentId: string): Promise<void> {
  try {
    const db = createServiceClient();
    const { data: c } = await db.from("comments")
      .select("status,body,author_id,parent_id,show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds")
      .eq("id", commentId).maybeSingle();
    if (c?.status !== "published" || !c.author_id || !c.body) return;

    const input = {
      payload: { targetId: commentId, actorId: c.author_id },
      boundary: {
        showId: c.show_id, editionId: c.spoiler_edition_id,
        episode: c.spoiler_episode, seconds: c.spoiler_seconds,
      },
    };
    // A restore or reclassify can publish the same comment again; never notify anyone twice.
    const { data: sent } = await db.from("notifications").select("user_id").eq("target_id", commentId);
    const skip = new Set([c.author_id, ...(sent ?? []).map((n) => n.user_id)]);
    if (c.parent_id) {
      const { data: parent } = await db.from("comments")
        .select("author_id").eq("id", c.parent_id).maybeSingle();
      if (parent?.author_id && !skip.has(parent.author_id)) {
        skip.add(parent.author_id);
        await notify({ ...input, kind: "reply", userId: parent.author_id });
      }
    }

    const names = new Set<string>();
    for (const match of c.body.matchAll(/(?<![\w@])@([A-Za-z0-9_]{3,30})(?!\w)/g)) {
      names.add(match[1].toLowerCase());
      if (names.size === 5) break;
    }
    if (!names.size) return;
    const { data: profiles } = await db.from("profiles").select("id").in("username", [...names]);
    for (const { id } of profiles ?? []) {
      if (!skip.has(id)) await notify({ ...input, kind: "mention", userId: id });
    }
  } catch {
    // A failed lookup must not turn a successful publication into a failed action.
  }
}
