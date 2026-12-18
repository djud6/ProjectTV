import { expect, it } from "vitest";
import { branding, screenBranding } from "./schema";

it("holds episode references and endgame language without a current season", () => {
  for (const text of ["S2E8", "Episode 42", "the winner", "Special-A"]) {
    expect(screenBranding(text, ["Special-A"])).toBe("quarantined");
  }
  expect(screenBranding("Weekly watch parties", [])).toBe("quarantined");
  expect(screenBranding("Weekly watch parties", ["S1E1"])).toBe("published");
});

it("limits branding to plain fields and a hex color", () => {
  expect(branding.safeParse({ tagline: "", bio: "", accent_color: "url(example)" }).success).toBe(false);
});
