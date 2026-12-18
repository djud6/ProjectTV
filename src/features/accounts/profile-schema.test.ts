import { describe, expect, it } from "vitest";
import { avatarExtension, profileInput, screenProfileText, usernameWords } from "./profile-schema";

const episodes = [
  { order: 1, code: "S1E1", seasonId: "s1" },
  { order: 2, code: "S1E2", seasonId: "s1" },
];

describe("profileInput", () => {
  it("trims and accepts empty optional text", () => {
    expect(profileInput.parse({ displayName: "  Sam ", bio: "", isPrivate: true })).toEqual({
      displayName: "Sam", bio: "", isPrivate: true, removeAvatar: false,
    });
  });
  it("rejects long bios", () => {
    expect(profileInput.safeParse({ displayName: "", bio: "x".repeat(501), isPrivate: false }).success).toBe(false);
  });
});

describe("screenProfileText", () => {
  it("allows generic text", () => {
    expect(screenProfileText("Reality TV fan from Leeds", [episodes])).toBe(true);
  });
  it("refuses episode references and endgame wording", () => {
    expect(screenProfileText("S1E2 changed everything", [episodes])).toBe(false);
    expect(screenProfileText("Still crying about who won the season", [episodes])).toBe(false);
  });
});

describe("avatarExtension", () => {
  it("detects real image signatures", () => {
    expect(avatarExtension(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(avatarExtension(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(avatarExtension(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe("webp");
  });
  it("rejects anything else", () => {
    expect(avatarExtension(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("usernameWords", () => {
  it("splits camelCase and underscores so whole-word screening applies", () => {
    expect(usernameWords("RubyWins")).toBe("Ruby Wins");
    expect(usernameWords("ruby_wins")).toBe("ruby wins");
    expect(screenProfileText(usernameWords("JessWon"), [episodes])).toBe(false);
    expect(screenProfileText(usernameWords("villa_fan_99"), [episodes])).toBe(true);
  });
});

