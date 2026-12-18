import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), getUser: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
  createServiceClient: () => ({ from: () => ({ insert: mocks.insert }) }),
}));
import { sanitizeProps, track } from "./track";

describe("sanitizeProps", () => {
  it("keeps ids and enums, drops long text and bad keys", () => {
    expect(sanitizeProps({ eventId: "e1", kind: "spoiler", ok: true, n: 3, body: "x".repeat(65), "bad key": "v", inf: Infinity }))
      .toEqual({ eventId: "e1", kind: "spoiler", ok: true, n: 3 });
  });
});

describe("track", () => {
  beforeEach(() => vi.clearAllMocks());
  it("records the event with the signed-in user's id", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    mocks.insert.mockResolvedValue({ error: null });
    await track("follow", { followeeId: "u2" });
    expect(mocks.insert).toHaveBeenCalledWith({ name: "follow", user_id: "u1", props: { followeeId: "u2" } });
  });
  it("never throws", async () => {
    mocks.getUser.mockRejectedValue(new Error("down"));
    await expect(track("signup")).resolves.toBeUndefined();
  });
});
