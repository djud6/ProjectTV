import { describe, expect, it } from "vitest";
import { referencedOrders, screenComment } from "./screen";

// Mirrors the seed show: S1E1–S1E5, S1 Reunion (order 6), S2E1–S2E4 (orders 7–10).
const episodes = [
  ...[1, 2, 3, 4, 5].map((n) => ({ order: n, code: `S1E${n}`, seasonId: "s1" })),
  { order: 6, code: "S1 Reunion", seasonId: "s1" },
  ...[1, 2, 3, 4].map((n) => ({ order: 6 + n, code: `S2E${n}`, seasonId: "s2" })),
];

describe("screenComment", () => {
  it("publishes an ordinary comment", () => {
    expect(screenComment("That pool scene was chaotic", 2, episodes)).toEqual({ action: "publish" });
  });

  it("holds a comment tagged E2 that mentions E10 (PRD test 3)", () => {
    const v = screenComment("wait until E10 though", 2, episodes);
    expect(v).toMatchObject({ action: "hold", referencedOrder: 10 });
  });

  it("holds a reference to a later display code", () => {
    expect(screenComment("the s2e3 drama!!", 5, episodes)).toMatchObject({ action: "hold", referencedOrder: 9 });
    expect(screenComment("can't wait for the S1 Reunion", 3, episodes)).toMatchObject({ action: "hold" });
  });

  it("allows references at or before the boundary", () => {
    expect(screenComment("S1E2 was better than episode 1", 3, episodes)).toEqual({ action: "publish" });
  });

  it("reads bare numbers in the given context season, not the boundary's", () => {
    // An event for S2E1 is visible from the S1 Reunion (order 6).
    expect(screenComment("Episode 1: they kiss", 6, episodes)).toEqual({ action: "publish" });
    expect(screenComment("Episode 1: they kiss", 6, episodes, "s2")).toMatchObject({ action: "hold", referencedOrder: 7 });
  });

  it("reads a bare episode number in the season being discussed", () => {
    expect(referencedOrders("ep 4", episodes, "s1")).toEqual([4]);
    expect(referencedOrders("ep 4", episodes, "s2")).toEqual([4, 10]);
    expect(screenComment("ep 4 is where it turns", 5, episodes)).toEqual({ action: "publish" });
    expect(screenComment("ep 4 is where it turns", 8, episodes)).toMatchObject({ action: "hold", referencedOrder: 10 });
  });

  it("holds outcome statements like poll titles before the last episode", () => {
    for (const text of ["Ruby wins", "Ruby won it all", "Jess is crowned"]) {
      expect(screenComment(text, 1, episodes)).toMatchObject({ action: "hold" });
    }
    expect(screenComment("I won't lie, great episode", 1, episodes)).toEqual({ action: "publish" });
  });

  it("holds endgame wording before the last episode, allows it at the end", () => {
    expect(screenComment("I bet she leaves the villa", 3, episodes)).toMatchObject({ action: "hold" });
    expect(screenComment("the winners deserved it", 10, episodes)).toEqual({ action: "publish" });
  });

  it("doesn't match codes inside other words", () => {
    expect(referencedOrders("lifeS2E1x", episodes)).toEqual([]);
  });

  it("holds admin spoiler terms before the episode they become safe at", () => {
    const withTerms = episodes.map((e) => (e.order === 5 ? { ...e, terms: ["Ruby", "Casa Amor"] } : e));
    expect(screenComment("can't believe ruby is coming", 2, withTerms)).toMatchObject({ action: "hold", referencedOrder: 5 });
    expect(screenComment("Casa  Amor vibes", 2, withTerms)).toMatchObject({ action: "hold" });
    expect(screenComment("casa amor vibes", 4, withTerms)).toMatchObject({ action: "hold", referencedOrder: 5 });
    expect(screenComment("Rubyesque outfit", 2, withTerms)).toEqual({ action: "publish" });
    expect(screenComment("Ruby is great", 5, withTerms)).toEqual({ action: "publish" });
  });

  it("screens terms carried by placeholder episodes without matching everything", () => {
    const withPlaceholder = [...episodes, { order: 11, code: "", seasonId: null, terms: ["Zed"] }];
    expect(screenComment("a normal comment", 2, withPlaceholder)).toEqual({ action: "publish" });
    expect(screenComment("zed arrives", 10, withPlaceholder)).toMatchObject({ action: "hold", referencedOrder: 11 });
  });

  it("matches terms and codes regardless of Unicode composition or width", () => {
    const withTerms = episodes.map((e) => (e.order === 5 ? { ...e, terms: ["José"] } : e));
    expect(screenComment("José is coming", 2, withTerms)).toMatchObject({ action: "hold" });
    expect(screenComment("José is coming", 2, withTerms)).toMatchObject({ action: "hold" });
    expect(screenComment("Ｓ２Ｅ３ drama", 5, episodes)).toMatchObject({ action: "hold", referencedOrder: 9 });
  });

  it("fails closed on references it can't place and on a missing catalog", () => {
    expect(screenComment("wait until E99", 2, episodes)).toMatchObject({ action: "hold" });
    expect(screenComment("episode 42 though", 2, episodes)).toMatchObject({ action: "hold" });
    expect(screenComment("S3E1 is going to be wild", 2, episodes)).toMatchObject({ action: "hold" });
    expect(screenComment("an ordinary comment", 2, [])).toMatchObject({ action: "hold" });
    // Known, earlier references still publish.
    expect(screenComment("E1 was fun, and s1e2 too", 3, episodes)).toEqual({ action: "publish" });
  });
});
