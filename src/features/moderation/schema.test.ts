import { describe, expect, it } from "vitest";
import { reportInput } from "./report";
import { appealInput, blockInput, moderationInput } from "./schema";
const targetId = "10000000-0000-4000-8000-000000000001";
const base = { targetType: "comment", targetId, note: "Please review" };
describe("moderation input boundaries", () => {
  it("accepts reports and trims notes", () => { expect(reportInput.parse({ ...base, kind: "spoiler", note: " test " }).note).toBe("test"); });
  it("rejects arbitrary targets, ids, kinds and oversized notes", () => {
    for (const change of [{ targetType: "episodes" }, { targetId: "bad" }, { kind: "remove" }, { note: "x".repeat(1001) }]) expect(reportInput.safeParse({ ...base, kind: "spoiler", ...change }).success).toBe(false);
  });
  it("requires meaningful appeal and resolution notes", () => {
    expect(appealInput.safeParse({ ...base, note: " " }).success).toBe(false);
    expect(moderationInput.safeParse({ ...base, action: "remove", note: " " }).success).toBe(false);
  });
  it("requires valid reclassification and future suspensions", () => {
    expect(moderationInput.safeParse({ ...base, action: "reclassify" }).success).toBe(false);
    expect(moderationInput.safeParse({ ...base, action: "reclassify", episode: -1 }).success).toBe(false);
    expect(moderationInput.safeParse({ ...base, action: "reclassify", episode: 2, seconds: 0 }).success).toBe(true);
    expect(moderationInput.safeParse({ ...base, action: "suspend", until: "2000-01-01T00:00:00Z" }).success).toBe(false);
    expect(moderationInput.safeParse({ ...base, action: "suspend", until: "2099-01-01T00:00:00Z" }).success).toBe(true);
  });
  it("validates block identifiers", () => { expect(blockInput.safeParse(targetId).success).toBe(true); expect(blockInput.safeParse("bad").success).toBe(false); });
});
