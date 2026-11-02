import { z } from "zod";

export const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(72),
});

export const oauthProviders = ["google", "apple", "discord"] as const;
export type OAuthProvider = (typeof oauthProviders)[number];

/**
 * Social providers enabled for this deployment, from NEXT_PUBLIC_AUTH_PROVIDERS (comma-separated).
 * Which provider the beta uses is still an open question in docs/decisions.md, so none is assumed.
 */
export function enabledProviders(raw = process.env.NEXT_PUBLIC_AUTH_PROVIDERS): OAuthProvider[] {
  return (raw ?? "")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter((p): p is OAuthProvider => (oauthProviders as readonly string[]).includes(p));
}

/**
 * Only same-site relative paths survive, so `?next=` can't be used as an open redirect.
 * Rejects protocol-relative (`//evil`, also after dot-segment normalisation), backslash tricks
 * (`/\evil`) and absolute URLs.
 */
export function safeNext(next: string | null | undefined, fallback = "/onboarding"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  try {
    const url = new URL(next, "http://local.invalid");
    if (url.origin !== "http://local.invalid") return fallback;
    // Dot segments can normalise into a protocol-relative path (`/a/..//evil` -> `//evil`).
    if (url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

export type AuthFormState = { error?: string; message?: string } | undefined;
