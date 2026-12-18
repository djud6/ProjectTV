import { z } from "zod";
import { progressInput } from "../progress/schema";

// Provisional until the founder decides (docs/decisions.md open question). 13 is the floor most
// platforms use for COPPA/GDPR-K reasons; raise it here and in the form copy if the founder picks higher.
export const minimumAge = 13;

/** Whole years between a YYYY-MM-DD birth date and `today` (UTC calendar dates). */
export function ageOn(birthDate: string, today: Date): number {
  const [y, m, d] = birthDate.split("-").map(Number);
  const age = today.getUTCFullYear() - y;
  const hadBirthday = today.getUTCMonth() + 1 > m || (today.getUTCMonth() + 1 === m && today.getUTCDate() >= d);
  return hadBirthday ? age : age - 1;
}

export const onboardingInput = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9_]{3,30}$/, "Use 3–30 letters, numbers or underscores.")
    .refine((name) => !/^user_[a-f0-9]{25}$/i.test(name), "Choose a username of your own."),
  shows: z.array(progressInput).max(100).refine(
    (shows) => new Set(shows.map((show) => show.showId)).size === shows.length,
    "Choose each show once.",
  ),
  // Used only to check the minimum age; the birth date itself is never stored.
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth.")
    .refine((date) => !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && ageOn(date, new Date()) < 120, "Enter your date of birth.")
    .refine((date) => ageOn(date, new Date()) >= minimumAge, `You need to be at least ${minimumAge} to use SceneTalk.`),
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
