import { describe, expect, it } from "vitest";
import { progressInput } from "./schema";

const show = "5e000000-0000-0000-0000-000000000001";
const edition = "ed000000-0000-0000-0000-000000000001";

describe("progressInput", () => {
  it("accepts a mid-episode position", () => {
    const r = progressInput.parse({ showId: show, editionId: edition, episode: 3, positionSeconds: 1390 });
    expect(r).toEqual({
      showId: show,
      editionId: edition,
      episode: 3,
      positionSeconds: 1390,
      episodeCompleted: false,
    });
  });

  it("normalises 'not started' to no position", () => {
    const r = progressInput.parse({
      showId: show,
      editionId: null,
      episode: 0,
      positionSeconds: 500,
      episodeCompleted: true,
    });
    expect(r.positionSeconds).toBe(0);
    expect(r.episodeCompleted).toBe(false);
  });

  it.each([
    { showId: "not-a-uuid", editionId: null, episode: 1 },
    { showId: show, editionId: null, episode: -1 },
    { showId: show, editionId: null, episode: 1.5 },
    { showId: show, editionId: null, episode: 1, positionSeconds: -10 },
  ])("rejects %o", (input) => {
    expect(progressInput.safeParse(input).success).toBe(false);
  });
});
