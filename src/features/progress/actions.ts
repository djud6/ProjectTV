"use server";

import { revalidatePath } from "next/cache";
import { track } from "@/lib/analytics/track";
import { createClient } from "@/lib/supabase/server";
import { progressInput, type SetProgressInput, type SetProgressResult } from "./schema";

/**
 * The only way viewer_progress changes (contract §3). Call it only after the user explicitly
 * confirms, e.g. from <ProgressPrompt>; never as a side effect of viewing, joining or voting.
 */
export async function setProgress(input: SetProgressInput): Promise<SetProgressResult> {
  const parsed = progressInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const p = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  if (p.editionId !== null) {
    const { data: edition } = await supabase
      .from("editions")
      .select("id")
      .eq("id", p.editionId)
      .eq("show_id", p.showId)
      .maybeSingle();
    if (!edition) return { ok: false, error: "unknown_episode" };
  }
  if (p.episode > 0) {
    const { data: episode } = await supabase
      .from("episodes")
      .select("id")
      .eq("show_id", p.showId)
      .eq("episode_order", p.episode)
      .maybeSingle();
    if (!episode) return { ok: false, error: "unknown_episode" };
  }

  // RLS ("own progress") pins user_id to auth.uid(), so a forged id can't write someone else's row.
  const { error } = await supabase.from("viewer_progress").upsert({
    user_id: user.id,
    show_id: p.showId,
    edition_id: p.editionId,
    episode_order: p.episode,
    position_seconds: p.positionSeconds,
    episode_completed: p.episodeCompleted,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: "failed" };
  await track("progress_set", { showId: p.showId, episode: p.episode, completed: p.episodeCompleted });

  // Moving back can lock content that cached pages already show, so drop every cached page.
  revalidatePath("/", "layout");
  return { ok: true };
}
