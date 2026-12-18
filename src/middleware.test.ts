import { describe, expect, it } from "vitest";
import { onboardingExempt } from "./middleware";

describe("onboardingExempt", () => {
  it("lets auth, onboarding, API and policy pages through", () => {
    for (const path of ["/onboarding", "/auth/callback", "/sign-in", "/sign-up", "/api/search", "/terms", "/privacy"]) {
      expect(onboardingExempt(path)).toBe(true);
    }
  });
  it("holds everything else, including look-alike prefixes", () => {
    for (const path of ["/", "/shows/villa-confidential", "/events", "/settings", "/onboardingx", "/termsandmore"]) {
      expect(onboardingExempt(path)).toBe(false);
    }
  });
});
