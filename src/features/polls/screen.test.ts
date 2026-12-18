import { describe, expect, it, vi } from "vitest";
import { screenPoll } from "./screen";

const { createServiceClient, loadScreenEpisodes } = vi.hoisted(() => ({ createServiceClient: vi.fn(), loadScreenEpisodes: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createServiceClient }));
vi.mock("@/features/discussions/screen-context", () => ({ loadScreenEpisodes }));

const poll = { id: "poll", show_id: "show", spoiler_episode: 1, title: "Best scene so far?" };
const options = [1, 2].map(n => ({
 id: String(n), show_id: "show", spoiler_episode: n, label: "S1E2",
}));
const episodes = [1, 2].map(n => ({ order: n, code: "S1E" + n, seasonId: "season" }));

function setup(title = poll.title, catalogLoads = true) {
 // The loader returns null when any page of the catalog fails to load.
 loadScreenEpisodes.mockResolvedValue(catalogLoads ? new Map([["show", episodes]]) : null);
 const guards = {
  match: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  is: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn().mockResolvedValue({ data: { id: "updated" } }),
 };
 const update = vi.fn().mockReturnValue(guards);
 const reads = {
  polls: { eq: vi.fn().mockReturnThis(), maybeSingle: async () => ({ data: { ...poll, title } }) },
  poll_options: { eq: vi.fn().mockReturnThis(), data: options },
 };
 createServiceClient.mockReturnValue({
  from: (table: keyof typeof reads) => ({ select: () => reads[table], update }),
 });
 return { update, guards };
}

describe("saved poll screening", () => {
 it("screens the same label at each option boundary and applies the title last", async () => {
  const { update, guards } = setup();
  await expect(screenPoll(poll.id)).resolves.toBe(false);
  expect(update.mock.calls).toEqual([
   [{ status: "quarantined" }], [{ status: "published" }], [{ status: "published" }],
  ]);
  expect(guards.match.mock.calls).toEqual([[options[0]], [options[1]], [poll]]);
  expect(guards.eq.mock.calls).toEqual(Array(3).fill(["status", "pending"]));
 });

 it("holds a title with endgame wording", async () => {
  const { update } = setup("Who was eliminated?");
  await screenPoll(poll.id);
  expect(update).toHaveBeenLastCalledWith({ status: "quarantined" });
 });

 it("leaves everything pending when the catalog is incomplete", async () => {
  const { update } = setup(poll.title, false);
  await expect(screenPoll(poll.id)).resolves.toBe(false);
  expect(update).not.toHaveBeenCalled();
 });
});
