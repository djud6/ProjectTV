import { beforeEach, expect, it, vi } from "vitest";
import { notify } from "@/features/notifications/notify";
import { notifyComment } from "./notify-comment";

const db = vi.hoisted(() => ({
  from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(), in: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => db }));
vi.mock("@/features/notifications/notify", () => ({ notify: vi.fn() }));

const comment = {
  status: "published", author_id: "author", parent_id: "parent", body: "@Parent @Viewer @viewer",
  show_id: "show", spoiler_edition_id: "cut", spoiler_episode: 7, spoiler_seconds: 42,
};
const input = {
  payload: { targetId: "new", actorId: "author" },
  boundary: { showId: "show", editionId: "cut", episode: 7, seconds: 42 },
};

beforeEach(() => {
  vi.clearAllMocks();
  db.in.mockImplementation((_: string, names: string[]) => ({ data: names.map(id => ({ id })) }));
});

it("delegates visibility and blocks to notify with only IDs and the reply's boundary", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: comment })
    .mockResolvedValueOnce({ data: { author_id: "parent" } });
  await notifyComment("new");
  expect(vi.mocked(notify).mock.calls).toEqual([
    [{ ...input, kind: "reply", userId: "parent" }],
    [{ ...input, kind: "mention", userId: "viewer" }],
  ]);
});

it.each(["pending", "quarantined"])("skips %s comments before recipient lookup", async status => {
  db.maybeSingle.mockResolvedValueOnce({ data: { ...comment, status } });
  await notifyComment("new");
  expect(db.from).toHaveBeenCalledTimes(1);
  expect(notify).not.toHaveBeenCalled();
});

it("skips self-replies and self-mentions", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: { ...comment, body: "@Author" } })
    .mockResolvedValueOnce({ data: { author_id: "author" } });
  await notifyComment("new");
  expect(notify).not.toHaveBeenCalled();
});

it("looks up at most five distinct valid handles", async () => {
  const body = "x@mail.com @ab @" + "a".repeat(31) + " @One @one @two @a_3 @four @five @six";
  db.maybeSingle.mockResolvedValueOnce({ data: { ...comment, parent_id: null, body } });
  await notifyComment("new");
  expect(db.in).toHaveBeenCalledWith("username", ["one", "two", "a_3", "four", "five"]);
  expect(notify).toHaveBeenCalledTimes(5);
});

it("does not notify anyone twice when a comment is published again", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: comment })
    .mockResolvedValueOnce({ data: { author_id: "parent" } });
  // notifications lookup: the parent author and one mention were already sent.
  db.eq.mockReturnValueOnce(db).mockReturnValueOnce({ data: [{ user_id: "parent" }, { user_id: "viewer" }] });
  await notifyComment("new");
  expect(notify).not.toHaveBeenCalled();
});
