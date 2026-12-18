"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { loadScreenEpisodes } from "../discussions/screen-context";
import { setProgress } from "../progress/actions";
import { onboardingInput, teenDefaults, type OnboardingInput, type OnboardingState } from "./onboarding-schema";
import { screenProfileText, usernameWords } from "./profile-schema";

export async function completeOnboarding(input: OnboardingInput): Promise<OnboardingState> {
  const parsed = onboardingInput.safeParse(input);
  if (!parsed.success) return { error: "Check your username and confirm your progress." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Sign in to finish onboarding." };
  const { data: profile, error: profileError } = await db.from("profiles")
    .select("onboarded_at").eq("id", user.id).single();
  if (profileError) return { error: "Could not load your profile. Try again." };
  if (profile.onboarded_at) return { complete: true };

  const { data: taken, error: lookupError } = await db.from("profiles").select("id")
    .ilike("username", parsed.data.username.replaceAll("_", "\\_")).neq("id", user.id).maybeSingle();
  if (lookupError) return { error: "Could not check your username. Try again." };
  if (taken) return { error: "That username is taken. Choose another." };
  // Usernames show up in page titles and link previews, so they get the same screening as bios.
  const catalog = await loadScreenEpisodes();
  if (!catalog) return { error: "Could not check your username. Try again." };
  if (!screenProfileText(usernameWords(parsed.data.username), [...catalog.values()])) {
    return { error: "Choose a username without episode references or names from the show." };
  }

  // Each save uses the same explicit-confirmation action as the rest of the app.
  // Keep onboarding incomplete on failure so the user can safely retry.
  for (const show of parsed.data.shows) {
    const result = await setProgress(show);
    if (!result.ok) return { error: "Could not save all progress. Check your selections and retry; some progress may already be saved." };
  }
  const { error: deleteError } = await db.from("favourite_shows").delete().eq("user_id", user.id);
  if (deleteError) return { error: "Could not save favourites. Please retry." };
  if (parsed.data.shows.length) {
    const { error } = await db.from("favourite_shows").insert(
      parsed.data.shows.map((show) => ({ user_id: user.id, show_id: show.showId })),
    );
    if (error) return { error: "Could not save favourites. Please retry." };
  }
  // These columns aren't client-writable: only this action sets them, after the checks above.
  const teen = teenDefaults(parsed.data.birthDate, new Date());
  const { error } = await createServiceClient().from("profiles").update({
    username: parsed.data.username,
    minor_until: teen.minorUntil,
    ...(teen.startPrivate ? { is_private: true } : {}),
    age_confirmed_at: new Date().toISOString(),
    onboarded_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", user.id);
  if (error) return { error: error.code === "23505" ? "That username is taken. Choose another." : "Could not finish onboarding. Please retry." };
  revalidatePath("/", "layout");
  return { complete: true };
}
