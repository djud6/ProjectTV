import { describe, expect, it } from "vitest";
import { eventInput, rsvpInput, rescheduleInput } from "./schema";
const valid={ episodeId: "e9000000-0000-0000-0000-000000000001", title: " Watch together ", description: "", startsAt: "2026-11-15T20:00:00-05:00", hostTimeZone: "America/New_York", visibility: "private", capacity: null, spoilerMode: "first_watch" };
describe("event input", () => {
 it("trims text and normalizes explicit instants to UTC", () => { const p=eventInput.parse(valid); expect(p.title).toBe("Watch together"); expect(p.startsAt).toBe("2026-11-16T01:00:00.000Z"); });
 it.each([{ title: " " }, { title: "x".repeat(121) }, { description: "x".repeat(3001) }, { startsAt: "2026-11-15T20:00" }, { hostTimeZone: "Mars/Olympus" }, { hostTimeZone: "" }, { episodeId: "bad" }, { visibility: "friends" }, { capacity: 0 }, { capacity: 1.5 }, { capacity: 10001 }, { spoilerMode: "spoilers" }])("rejects invalid fields %j", patch => { expect(eventInput.safeParse({ ...valid, ...patch }).success).toBe(false); });
 it("does not accept client authority or boundary fields", () => { const p=eventInput.parse({ ...valid, hostId: "attacker", status: "published", spoilerEpisode: 0 }); expect(p).not.toHaveProperty("hostId"); expect(p).not.toHaveProperty("status"); expect(p).not.toHaveProperty("spoilerEpisode"); });
 it("validates RSVP ids and tokens", () => { expect(rsvpInput.safeParse({ eventId: valid.episodeId, token: "bad" }).success).toBe(false); expect(rsvpInput.parse({ eventId: valid.episodeId }).token).toBeNull(); });
 it("validates reschedule instants", () => { expect(rescheduleInput.safeParse({ id: valid.episodeId, startsAt: "tomorrow", hostTimeZone: "UTC" }).success).toBe(false); });
});
