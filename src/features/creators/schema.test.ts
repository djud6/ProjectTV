import { expect, it } from "vitest";
import { branding, screenBranding } from "./schema";

const ep = (code: string) => ({ order: 1, code, seasonId: null });

it("holds episode references and endgame language without a current season", () => {
  for (const text of ["S2E8", "Episode 42", "the winner", "Special-A"]) {
    expect(screenBranding(text, [[ep("Special-A")]])).toBe("quarantined");
  }
  expect(screenBranding("Weekly watch parties", [])).toBe("quarantined");
  expect(screenBranding("Weekly watch parties", [[ep("S1E1")]])).toBe("published");
});

it("holds admin spoiler terms from any show", () => {
  const catalog = [[ep("S1E1")], [{ ...ep("S1E9"), order: 9, terms: ["Ruby"] }]];
  expect(screenBranding("Ruby fan club", catalog)).toBe("quarantined");
  expect(screenBranding("Reality fan club", catalog)).toBe("published");
});

it("limits branding to plain fields and a hex color", () => {
  expect(branding.safeParse({ tagline: "", bio: "", accent_color: "url(example)" }).success).toBe(false);
});
