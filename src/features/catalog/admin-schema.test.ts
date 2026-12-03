import { describe, expect, it } from "vitest";
import { catalogImport, catalogRecord, creatorInput } from "../../../scripts/catalog-schema.mjs";

const id = "10000000-0000-0000-0000-000000000001";
const episode = { type: "episodes", show_id: id, season_id: null, episode_order: 1, display_code: "S1E1", runtime_seconds: 2700, air_date: null, source: "Attribution" };
describe("catalog validation", () => {
  it("accepts write-only titles and omission on edits", () => {
    expect(catalogRecord.safeParse(episode).success).toBe(true);
    expect(catalogRecord.safeParse({ ...episode, title: "Arrivals" }).success).toBe(true);
  });
  it.each([{ source: " " }, { episode_order: 0 }, { runtime_seconds: -1 }, { show_id: "bad" }, { air_date: "2026-02-30" }, { display_code: "Winner revealed" }, { role: "admin" }])("rejects malformed records %o", patch => {
    expect(catalogRecord.safeParse({ ...episode, ...patch }).success).toBe(false);
  });
  it("validates the whole import and creator UUID", () => {
    expect(catalogImport.safeParse([episode, { ...episode, source: "" }]).success).toBe(false);
    expect(catalogImport.safeParse([]).success).toBe(false);
    expect(creatorInput.safeParse({ userId: id }).success).toBe(true);
    expect(creatorInput.safeParse({ userId: id, role: "admin" }).success).toBe(false);
  });
});
