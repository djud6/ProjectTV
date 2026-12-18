import { describe, expect, it } from "vitest";
import { credentials, enabledProviders, safeNext } from "./auth-schema";

describe("safeNext", () => {
  it.each([
    ["/shows/villa-confidential", "/shows/villa-confidential"],
    ["/events?show=1#top", "/events?show=1#top"],
    ["/search?q=LOCKED#LOCKED", "/search"],
    ["/events?show=LOCKED", "/events"],
    ["/onboarding", "/onboarding"],
  ])("keeps same-site path %s", (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example/phish",
    "//evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "shows",
    "/a/..//evil.example",
    "/u/LOCKED_handle",
    "/c/LOCKED_handle",
    "/a/../..//evil.example/path",
    "/./%2e%2e//evil.example",
  ])("falls back for %s", (input) => {
    expect(safeNext(input)).toBe("/onboarding");
  });
});

describe("enabledProviders", () => {
  it("is empty by default", () => {
    expect(enabledProviders("")).toEqual([]);
    expect(enabledProviders(undefined)).toEqual([]);
  });

  it("keeps known providers only", () => {
    expect(enabledProviders(" Google, myspace ,discord")).toEqual(["google", "discord"]);
  });
});

describe("credentials", () => {
  it("normalises email", () => {
    expect(credentials.parse({ email: " Mid@SceneTalk.test ", password: "password123" }).email).toBe(
      "mid@scenetalk.test",
    );
  });

  it("rejects short passwords and bad emails", () => {
    expect(credentials.safeParse({ email: "mid@scenetalk.test", password: "short" }).success).toBe(false);
    expect(credentials.safeParse({ email: "nope", password: "password123" }).success).toBe(false);
  });
});
