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

/**
 * Teen defaults (TikTok model): under-16s start private; under-18s get a minor_until date, rounded
 * up to the first of the next month so the birth date itself is never stored.
 */
export function teenDefaults(birthDate: string, today: Date): { minorUntil: string | null; startPrivate: boolean } {
  const age = ageOn(birthDate, today);
  if (age >= 18) return { minorUntil: null, startPrivate: false };
  const [y, m] = birthDate.split("-").map(Number);
  // First day of the month after the 18th birthday (m is 1-based, so Date.UTC's month m is "next").
  const minorUntil = new Date(Date.UTC(y + 18, m, 1)).toISOString().slice(0, 10);
  return { minorUntil, startPrivate: age < 16 };
}

/** True only for a real calendar date: Date.parse would turn 2010-02-30 into 2 March. */
export function isRealDate(date: string): boolean {
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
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
    .refine((date) => isRealDate(date) && ageOn(date, new Date()) < 120, "Enter your date of birth.")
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
