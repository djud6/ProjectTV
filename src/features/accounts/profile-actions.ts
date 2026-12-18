"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import type { ScreenEpisode } from "../discussions/screen";
import { avatarExtension, avatarMaxBytes, profileInput, screenProfileText, type ProfileState } from "./profile-schema";

export async function updateProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const parsed = profileInput.safeParse({
    displayName: String(form.get("displayName") ?? ""),
    bio: String(form.get("bio") ?? ""),
    isPrivate: form.get("isPrivate") === "on",
    removeAvatar: form.get("removeAvatar") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your profile details." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Sign in to edit your profile." };
  const { data: profile, error: profileError } = await db.from("profiles")
    .select("username, avatar_url, suspended_until").eq("id", user.id).single();
  if (profileError) return { error: "Could not load your profile. Try again." };
  if (profile.suspended_until && new Date(profile.suspended_until) > new Date()) {
    return { error: "Your account is suspended, so you can't edit your profile right now." };
  }

  // The whole catalog, paged past PostgREST's row cap, so no episode code escapes screening.
  const episodeRows: { show_id: string; episode_order: number; display_code: string; season_id: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("episodes").select("id, show_id, episode_order, display_code, season_id")
      .order("id").range(from, from + 999);
    if (error) return { error: "Could not check your profile text. Try again." };
    episodeRows.push(...data);
    if (data.length < 1000) break;
  }
  const byShow = new Map<string, ScreenEpisode[]>();
  for (const e of episodeRows) {
    byShow.set(e.show_id, [...(byShow.get(e.show_id) ?? []), { order: e.episode_order, code: e.display_code, seasonId: e.season_id }]);
  }
  const { displayName, bio, isPrivate, removeAvatar } = parsed.data;
  if (!screenProfileText(displayName, [...byShow.values()]) || !screenProfileText(bio, [...byShow.values()])) {
    return { error: "Your profile is shown to people who haven't watched anything yet, so leave out episode references and results." };
  }

  let avatarPath: string | null = removeAvatar ? null : profile.avatar_url;
  const file = form.get("avatar");
  if (file instanceof File && file.size > 0) {
    if (file.size > avatarMaxBytes) return { error: "Choose an image under 2 MB." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const ext = avatarExtension(bytes);
    if (!ext) return { error: "Use a PNG, JPEG or WebP image." };
    avatarPath = `${user.id}/${randomUUID().replaceAll("-", "")}.${ext}`;
    // The user's own client, so storage RLS confines the upload to their folder.
    const { error } = await db.storage.from("avatars").upload(avatarPath, bytes, {
      contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
    });
    if (error) return { error: "Could not upload your picture. Try again." };
  }

  // Display name, bio and avatar aren't directly updatable by users (they skip screening otherwise).
  const { error } = await createServiceClient().from("profiles").update({
    display_name: displayName || null,
    bio: bio || null,
    avatar_url: avatarPath,
    is_private: isPrivate,
    updated_at: new Date().toISOString(),
  }).eq("id", user.id);
  if (error) return { error: "Could not save your profile. Try again." };
  if (profile.avatar_url && profile.avatar_url !== avatarPath) {
    await db.storage.from("avatars").remove([profile.avatar_url]);
  }
  revalidatePath(`/u/${profile.username}`);
  revalidatePath("/settings");
  return { saved: true };
}
