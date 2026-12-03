import { z } from "zod";
import { progressInput } from "../progress/schema";

export const onboardingInput = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9_]{3,30}$/, "Use 3–30 letters, numbers or underscores.")
    .refine((name) => !/^user_[a-f0-9]{25}$/i.test(name), "Choose a username of your own."),
  shows: z.array(progressInput).max(100).refine(
    (shows) => new Set(shows.map((show) => show.showId)).size === shows.length,
    "Choose each show once.",
  ),
  confirmed: z.boolean().refine((confirmed) => confirmed, "Confirm your progress before saving."),
});

export type OnboardingInput = z.input<typeof onboardingInput>;
export type OnboardingState = { error?: string; complete?: boolean };

export type OnboardingShow = {
  id: string;
  title: string;
  editions: { id: string; name: string; is_default: boolean }[];
  episodes: { episode_order: number; display_code: string }[];
};
