import { describe, expect, it } from "vitest";
import { formatTimestamp, needsConfirmation, parseTimestamp } from "./helpers";

describe("progress helpers", () => {
  it("parses timestamps and rejects malformed or overflowing seconds", () => {
    expect(parseTimestamp("23:10")).toBe(1390);
    expect(formatTimestamp(1390)).toBe("23:10");
    for (const value of ["", "-1:00", "1:60", "1:2", "1:00:00", "1.5:00"]) expect(parseTimestamp(value)).toBeNull();
  });
  it("confirms every newly unlocked position, completion or edition", () => {
    const saved = { editionId: "a", episode: 5, positionSeconds: 100, episodeCompleted: false };
    expect(needsConfirmation(saved, { ...saved, episode: 6 })).toBe(true);
    expect(needsConfirmation(saved, { ...saved, episodeCompleted: true })).toBe(true);
    expect(needsConfirmation(saved, { ...saved, editionId: "b", positionSeconds: 10 })).toBe(true);
    expect(needsConfirmation(saved, { ...saved, positionSeconds: 101 })).toBe(true);
    expect(needsConfirmation(saved, { ...saved, positionSeconds: 99 })).toBe(false);
    expect(needsConfirmation(saved, { ...saved, episode: 4 })).toBe(false);
    expect(needsConfirmation(saved, saved)).toBe(false);
    expect(needsConfirmation({ ...saved, episodeCompleted: true }, saved)).toBe(false);
  });
});
