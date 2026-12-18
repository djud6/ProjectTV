import { describe, expect, it } from "vitest";
import { ageOn, isRealDate, minimumAge, onboardingInput, teenDefaults } from "./onboarding-schema";

const showId = "11111111-1111-4111-8111-111111111111";
describe("onboarding validation", () => {
  it("allows skipping favourites with explicit confirmation", () => {
    expect(onboardingInput.safeParse({ username: "viewer_1", shows: [], birthDate: "1990-05-01", confirmed: true }).success).toBe(true);
  });
  it("requires explicit confirmation", () => {
    expect(onboardingInput.safeParse({ username: "viewer_1", shows: [], birthDate: "1990-05-01", confirmed: false }).success).toBe(false);
  });
  it.each(["ab", "spoiler/name", "user_1234567890123456789012345"])("rejects invalid or placeholder username %s", (username) => {
    expect(onboardingInput.safeParse({ username, shows: [], birthDate: "1990-05-01", confirmed: true }).success).toBe(false);
  });
  it("normalises not-started progress", () => {
    const result = onboardingInput.parse({ username: "viewer", birthDate: "1990-05-01", confirmed: true, shows: [{ showId, editionId: null, episode: 0, positionSeconds: 500, episodeCompleted: true }] });
    expect(result.shows[0]).toMatchObject({ positionSeconds: 0, episodeCompleted: false });
  });
  it("rejects duplicate shows", () => {
    const show = { showId, editionId: null, episode: 1 };
    expect(onboardingInput.safeParse({ username: "viewer", birthDate: "1990-05-01", confirmed: true, shows: [show, show] }).success).toBe(false);
  });
  it("refuses users under the minimum age and malformed dates", () => {
    const young = new Date();
    young.setUTCFullYear(young.getUTCFullYear() - minimumAge + 1);
    const birthDate = young.toISOString().slice(0, 10);
    expect(onboardingInput.safeParse({ username: "viewer", shows: [], birthDate, confirmed: true }).success).toBe(false);
    expect(onboardingInput.safeParse({ username: "viewer", shows: [], birthDate: "1990-13-45", confirmed: true }).success).toBe(false);
  });
});

describe("ageOn", () => {
  it("counts a birthday only once it has happened", () => {
    expect(ageOn("2010-06-15", new Date("2023-06-14T12:00:00Z"))).toBe(12);
    expect(ageOn("2010-06-15", new Date("2023-06-15T00:00:00Z"))).toBe(13);
  });
});

describe("teenDefaults", () => {
  const today = new Date("2026-12-18T12:00:00Z");
  it("leaves adults alone", () => {
    expect(teenDefaults("2000-03-04", today)).toEqual({ minorUntil: null, startPrivate: false });
  });
  it("makes under-16s private and records only the month after they turn 18", () => {
    expect(teenDefaults("2012-03-04", today)).toEqual({ minorUntil: "2030-04-01", startPrivate: true });
  });
  it("records 16- and 17-year-olds as minors without forcing privacy", () => {
    expect(teenDefaults("2009-12-31", today)).toEqual({ minorUntil: "2028-01-01", startPrivate: false });
  });
});

describe("isRealDate", () => {
  it("rejects dates that JavaScript would roll over", () => {
    expect(isRealDate("2010-02-30")).toBe(false);
    expect(isRealDate("2011-02-29")).toBe(false);
    expect(isRealDate("2012-02-29")).toBe(true);
    expect(onboardingInput.safeParse({ username: "viewer", shows: [], birthDate: "2010-02-30", confirmed: true }).success).toBe(false);
  });
});

