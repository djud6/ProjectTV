import { beforeEach, expect, it, vi } from "vitest";
import { notify, type NotifyInput } from "./notify";

const db = vi.hoisted(() => ({
  from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(), rpc: vi.fn(), insert: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => db }));

const input: NotifyInput = {
  userId: "viewer", kind: "reply", payload: { targetId: "comment", actorId: "author" },
  boundary: { showId: "show", editionId: "cut", episode: 3, seconds: 60 },
};
beforeEach(() => {
  vi.clearAllMocks();
  db.maybeSingle.mockResolvedValue({ data: { show_id: "show", edition_id: "cut",
    episode_order: 3, position_seconds: 60, episode_completed: false } });
  db.rpc.mockResolvedValue({ data: false });
});

it.each([{ episode: 4 }, { seconds: 61 }, { editionId: "other" }, { seconds: null }])(
  "skips locked boundaries %o", async change => {
    await notify({ ...input, boundary: { ...input.boundary, ...change } });
    expect(db.insert).not.toHaveBeenCalled();
  },
);
it("fails closed on missing progress, blocks and lookup failures", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: null });
  await notify(input);
  db.rpc.mockResolvedValueOnce({ data: true }).mockRejectedValueOnce(new Error());
  await notify(input);
  await notify(input);
  expect(db.insert).not.toHaveBeenCalled();
});
it("writes only IDs and boundary fields and absorbs write failures", async () => {
  db.insert.mockRejectedValueOnce(new Error());
  await notify(input);
  expect(db.insert).toHaveBeenCalledWith({
    user_id: "viewer", kind: "reply", target_id: "comment", actor_id: "author",
    show_id: "show", spoiler_edition_id: "cut", spoiler_episode: 3, spoiler_seconds: 60,
  });
});
