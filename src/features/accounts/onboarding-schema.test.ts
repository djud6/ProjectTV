import { describe, expect, it } from "vitest";
import { onboardingInput } from "./onboarding-schema";

const showId = "11111111-1111-4111-8111-111111111111";
describe("onboarding validation", () => {
  it("allows skipping favourites with explicit confirmation", () => {
    expect(onboardingInput.safeParse({ username: "viewer_1", shows: [], confirmed: true }).success).toBe(true);
  });
  it("requires explicit confirmation", () => {
    expect(onboardingInput.safeParse({ username: "viewer_1", shows: [], confirmed: false }).success).toBe(false);
  });
  it.each(["ab", "spoiler/name", "user_1234567890123456789012345"])("rejects invalid or placeholder username %s", (username) => {
    expect(onboardingInput.safeParse({ username, shows: [], confirmed: true }).success).toBe(false);
  });
  it("normalises not-started progress", () => {
    const result = onboardingInput.parse({ username: "viewer", confirmed: true, shows: [{ showId, editionId: null, episode: 0, positionSeconds: 500, episodeCompleted: true }] });
    expect(result.shows[0]).toMatchObject({ positionSeconds: 0, episodeCompleted: false });
  });
  it("rejects duplicate shows", () => {
    const show = { showId, editionId: null, episode: 1 };
    expect(onboardingInput.safeParse({ username: "viewer", confirmed: true, shows: [show, show] }).success).toBe(false);
  });
});
