import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEvent, editEvent, rescheduleEvent } from "./actions";

const { createClient, createServiceClient, loadScreenEpisodes } = vi.hoisted(() => ({
 createClient: vi.fn(), createServiceClient: vi.fn(), loadScreenEpisodes: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceClient }));
vi.mock("@/features/discussions/screen-context", () => ({ loadScreenEpisodes }));
vi.mock("@/lib/analytics/track", () => ({ track: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const id = "b1000000-0000-0000-0000-000000000001";
const input = {
 episodeId: "e9000000-0000-0000-0000-000000000002",
 title: "Watch party", description: "Join us tonight", startsAt: "2026-12-02T20:00:00Z",
 hostTimeZone: "UTC", visibility: "private", capacity: null, spoilerMode: "first_watch",
};
const saved = { title: input.title, description: input.description, show_id: "show", spoiler_episode: 1 };
const episodes = [
 { episode_order: 1, display_code: "S1E1", season_id: "season" },
 { episode_order: 2, display_code: "S1E2", season_id: "season" },
];

function setup(event = saved, catalog = { data: episodes, error: null as Error | null }) {
 const write = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: { id } }) };
 const client = { insert: vi.fn().mockReturnValue(write), update: vi.fn().mockReturnValue(write) };
 createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: "host" } } }) }, from: () => client });
 const row = { eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: event }) };
 const status = { eq: vi.fn().mockReturnThis() };
 const admin = { select: vi.fn().mockReturnValue(row), update: vi.fn().mockReturnValue(status) };
 // The loader returns null when the catalog can't be loaded completely.
 loadScreenEpisodes.mockResolvedValue(catalog.error ? null : new Map([["show",
  catalog.data.map(e => ({ order: e.episode_order, code: e.display_code, seasonId: e.season_id }))]]));
 const scheduled = (episodeId: string) => ({ maybeSingle: async () => ({
  data: (catalog.data as { id?: string; season_id: string }[]).find(e => e.id === episodeId) ?? null, error: null }) });
 createServiceClient.mockReturnValue({
  from: (table: string) => table === "events" ? admin : { select: () => ({ eq: (_: string, v: string) => scheduled(v) }) },
 });
 return { client, write, row, admin, status };
}

describe("event screening", () => {
 beforeEach(() => vi.resetAllMocks());

 it("inserts as pending and publishes only the exact screened text and boundary", async () => {
  const { client, admin, status } = setup();
  await expect(createEvent(input)).resolves.toBe(id);
  expect(client.insert).toHaveBeenCalledWith(expect.objectContaining({ status: "pending" }));
  expect(admin.update).toHaveBeenCalledWith({ status: "published" });
  expect(status.eq.mock.calls).toEqual([
   ["id", id], ["status", "pending"], ["title", saved.title], ["description", saved.description],
   ["show_id", saved.show_id], ["spoiler_episode", 1],
  ]);
 });

 it.each([{ title: "S1E2 recap" }, { description: "Discuss who was eliminated" }])(
  "quarantines an edited event with spoiler text in %o",
  async (text) => {
   const { client, admin } = setup({ ...saved, ...text });
   await editEvent(id, { ...input, ...text });
   expect(client.update).toHaveBeenCalledWith(expect.objectContaining({ status: "pending" }));
   expect(admin.update).toHaveBeenCalledWith({ status: "quarantined" });
  },
 );

 it("reads episode numbers in a premiere's own season, not its earlier boundary's", async () => {
  const premiere = [
   { id: "s1e1", episode_order: 1, display_code: "S1E1", season_id: "s1" },
   { id: "s2e1", episode_order: 2, display_code: "S2E1", season_id: "s2" },
  ];
  const { admin } = setup({ ...saved, title: "Episode 1: they kiss", episode_id: "s2e1" } as typeof saved,
   { data: premiere, error: null });
  await createEvent(input);
  expect(admin.update).toHaveBeenCalledWith({ status: "quarantined" });
 });

 it("leaves a rescheduled event pending when the catalog is unavailable", async () => {
  const { client, admin } = setup(saved, { data: [], error: new Error("Unavailable") });
  await rescheduleEvent({ ...input, id });
  expect(client.update).toHaveBeenCalledWith(expect.objectContaining({ status: "pending" }));
  expect(admin.update).not.toHaveBeenCalled();
 });

 it("skips service publication when the edit was rejected by RLS", async () => {
  const { write } = setup();
  write.single.mockResolvedValue({ data: null });
  await expect(editEvent(id, input)).rejects.toThrow("Unable to edit event.");
  expect(createServiceClient).not.toHaveBeenCalled();
 });
});
