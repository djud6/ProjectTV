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
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  try {
    const url = new URL(next, "http://local.invalid");
    if (url.origin !== "http://local.invalid") return fallback;
    // Dot segments can normalise into a protocol-relative path (`/a/..//evil` -> `//evil`).
    if (url.pathname.startsWith("//")) return fallback;
    if (/^\/(u|c)\//i.test(url.pathname) && !z.string().uuid().safeParse(url.pathname.slice(3)).success) {
      return fallback;
    }
    // Auth links and OAuth callbacks must not relay free text from search or fragments.
    const show = url.searchParams.get("show");
    const query = url.pathname === "/events" && show && (/^\d+$/.test(show) || z.string().uuid().safeParse(show).success)
      ? "?show=" + show
      : url.searchParams.get("sort") === "newest" ? "?sort=newest" : "";
    const hash = url.hash === "#top" || /^#c-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(url.hash)
      ? url.hash : "";
    return url.pathname + query + hash;
  } catch {
    return fallback;
  }
}

export type AuthFormState = { error?: string; message?: string } | undefined;
