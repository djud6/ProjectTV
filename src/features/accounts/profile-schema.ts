import { z } from "zod";
import { screenComment, type ScreenEpisode } from "../discussions/screen";

export const profileInput = z.object({
  displayName: z.string().trim().max(60, "Keep your display name under 60 characters."),
  bio: z.string().trim().max(500, "Keep your bio under 500 characters."),
  isPrivate: z.boolean(),
  removeAvatar: z.boolean().default(false),
});

export type ProfileInput = z.input<typeof profileInput>;
export type ProfileState = { error?: string; saved?: boolean };

export const avatarMaxBytes = 2 * 1024 * 1024;

/** Detects the image type from its first bytes; the browser-supplied MIME type can't be trusted. */
export function avatarExtension(bytes: Uint8Array): "png" | "jpg" | "webp" | null {
  const starts = (sig: number[], at = 0) => sig.every((b, i) => bytes[at + i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts([0xff, 0xd8, 0xff])) return "jpg";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

/**
 * Profile text appears everywhere the user does, with no spoiler boundary of its own, so it must be
 * safe for someone who has watched nothing: any episode reference or endgame wording is refused.
 */
export function screenProfileText(text: string, showsEpisodes: ScreenEpisode[][]): boolean {
  if (!text) return true;
  return showsEpisodes.every((episodes) => screenComment(text, 0, episodes).action === "publish");
}

/**
 * Usernames have no spaces, so split them into words ("RubyWins", "ruby_wins") before
 * screening; otherwise whole-word checks never fire. All-lowercase run-ons ("rubywins") still get
 * through; reports cover those.
 */
export function usernameWords(username: string): string {
  return username.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
}
