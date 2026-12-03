import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptPosition } from "./actions";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
 createClient: async () => ({ rpc, auth: { getUser: async () => ({ data: { user: { id: "viewer" } } }) } }),
}));
vi.mock("@/lib/analytics/track", () => ({ track: vi.fn() }));

const position = { eventId: "b3000000-0000-0000-0000-000000000001", episode: 3, seconds: 1500, editionId: null };

describe("room position consent", () => {
 beforeEach(() => rpc.mockReset());

 it("submits all displayed position fields including an unset edition", async () => {
  rpc.mockResolvedValue({ error: null });
  await expect(acceptPosition(position)).resolves.toBe("accepted");
  expect(rpc).toHaveBeenCalledWith("accept_room_position", {
   p_event: position.eventId, p_episode: 3, p_seconds: 1500, p_edition: null,
  });
 });

 it("returns a distinct result when the room has moved", async () => {
  rpc.mockResolvedValue({ error: { code: "PT409" } });
  await expect(acceptPosition(position)).resolves.toBe("moved");
  expect(rpc).toHaveBeenCalledTimes(1);
 });

 it("rejects missing position fields before calling the database", async () => {
  await expect(acceptPosition({ eventId: position.eventId, episode: 3, seconds: 1500 })).rejects.toThrow();
  expect(rpc).not.toHaveBeenCalled();
 });
});
