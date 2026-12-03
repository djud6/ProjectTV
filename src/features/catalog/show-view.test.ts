import { describe, expect, it } from "vitest";
import { buildSeasons, type EpisodeRow } from "./show-view";

const seasons = [
  { id: "s2", season_number: 2, title: null },
  { id: "s1", season_number: 1, title: null },
];
const ep = (id: string, season_id: string | null, order: number, code: string): EpisodeRow => ({
  id,
  season_id,
  episode_order: order,
  display_code: code,
  runtime_seconds: 2700,
});
const episodes = [
  ep("e3", "s2", 3, "S2E1"),
  ep("e1", "s1", 1, "S1E1"),
  ep("e2", "s1", 2, "S1 Reunion"),
  ep("e4", null, 4, "Movie"),
];

describe("buildSeasons", () => {
  it("groups by season in episode_order, with unseasoned episodes last", () => {
    const view = buildSeasons(seasons, episodes, []);
    expect(view.map((s) => s.label)).toEqual(["Season 1", "Season 2", "Specials"]);
    expect(view[0].episodes.map((e) => e.code)).toEqual(["S1E1", "S1 Reunion"]);
  });

  it("shows only titles supplied by visible_episode_titles", () => {
    const view = buildSeasons(seasons, episodes, [{ episode_id: "e1", title: "Arrivals" }]);
    const all = view.flatMap((s) => s.episodes);
    expect(all.find((e) => e.id === "e1")?.title).toBe("Arrivals");
    expect(all.filter((e) => e.title !== null)).toHaveLength(1);
  });

  it("drops empty seasons", () => {
    expect(buildSeasons(seasons, [ep("e1", "s1", 1, "S1E1")], [])).toHaveLength(1);
  });
});
