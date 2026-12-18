"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { loadScreenEpisodes } from "@/features/discussions/screen-context";
import { branding, screenBranding } from "./schema";

export async function saveBranding(form: FormData) {
  const fields = branding.parse(Object.fromEntries(form));
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new Error("Please sign in.");
  // SceneLock requires a valid show even at episode zero.
  const { data: show } = await db.from("shows").select("id").order("id").limit(1).single();
  if (!show) throw new Error("No catalog available.");
  const { data, error } = await db.from("creator_pages")
    .upsert({ ...fields, user_id: user.id, show_id: show.id })
    .select("tagline,bio,updated_at").single();
  if (error) throw new Error("Unable to save creator page.");

  // Whole catalog plus spoiler terms; null on any load error, which quarantines.
  const catalog = await loadScreenEpisodes();
  const status = catalog ? screenBranding(data.tagline + "\n" + data.bio, [...catalog.values()]) : "quarantined";
  // Moderation only. Never publish a newer edit using an earlier verdict.
  const { error: reviewError } = await createServiceClient().from("creator_pages").update({ status })
    .match({ user_id: user.id, status: "pending", updated_at: data.updated_at,
      tagline: data.tagline, bio: data.bio });
  if (reviewError) throw new Error("Saved, but review is pending.");
  revalidatePath("/c/[username]", "page");
}
