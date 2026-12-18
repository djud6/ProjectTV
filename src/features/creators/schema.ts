import { z } from "zod";
import { screenComment } from "@/features/discussions/screen";

export const branding = z.object({
  tagline: z.string().trim().max(120),
  bio: z.string().trim().max(2000),
  accent_color: z.string().regex(/^#[0-9a-f]{6}$/i),
});

export function screenBranding(text: string, codes: string[]) {
  // No episode context. Treat every catalog code as future, including specials.
  const episodes = codes.map(code => ({ code, order: 1, seasonId: null }));
  if (!episodes.length) return "quarantined";
  const verdict = screenComment(text, 0, episodes);
  return verdict.action === "hold" || /\b(?:s\d+\s*)?(?:e|ep|episode)\.?\s*\d+\b/i.test(text)
    ? "quarantined" : "published";
}
