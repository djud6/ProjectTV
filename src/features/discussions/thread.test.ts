import { describe, expect, it } from "vitest";
import { buildThreads, type CommentRow } from "./thread";

const row = (id: string, parent_id: string | null, created_at: string, scene_seconds: number | null = null): CommentRow => ({
  id,
  parent_id,
  author_id: "u",
  body: id,
  scene_seconds,
  spoiler_episode: 1,
  status: "published",
  edited_at: null,
  deleted_at: null,
  created_at,
  author: { username: "u" },
});

describe("buildThreads", () => {
  const rows = [
    row("late-anchor", null, "2026-11-01T10:00:00Z", 900),
    row("early-anchor", null, "2026-11-01T12:00:00Z", 60),
    row("no-anchor", null, "2026-11-01T13:00:00Z"),
    row("reply-2", "early-anchor", "2026-11-01T12:30:00Z"),
    row("reply-1", "early-anchor", "2026-11-01T12:10:00Z"),
  ];

  it("sorts by time in episode, unanchored last, with replies oldest first", () => {
    const t = buildThreads(rows, "scene");
    expect(t.map((n) => n.id)).toEqual(["early-anchor", "late-anchor", "no-anchor"]);
    expect(t[0].replies.map((n) => n.id)).toEqual(["reply-1", "reply-2"]);
  });

  it("sorts newest first", () => {
    expect(buildThreads(rows, "newest").map((n) => n.id)).toEqual(["no-anchor", "early-anchor", "late-anchor"]);
  });

  it("drops replies whose parent is hidden from the viewer", () => {
    const t = buildThreads([row("orphan", "hidden-parent", "2026-11-01T10:00:00Z")], "scene");
    expect(t).toEqual([]);
  });
});
