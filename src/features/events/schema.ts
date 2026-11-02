import { z } from "zod";
import { toUtc } from "@/lib/time";
export const eventId = z.string().uuid();
export const eventInput = z.object({
 episodeId: eventId,
 title: z.string().trim().min(1).max(120),
 description: z.string().trim().max(3000),
 startsAt: z.string().datetime({ offset: true }).transform(toUtc),
 hostTimeZone: z.string().refine(value => {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return value.trim().length > 0; } catch { return false; }
 }, "Choose a valid time zone"),
 visibility: z.enum(["public", "private"]),
 capacity: z.number().int().min(1).max(10000).nullable(),
 spoilerMode: z.enum(["first_watch", "rewatch"]),
});
export const rsvpInput = z.object({ eventId, token: eventId.nullable().default(null) });
export const rescheduleInput = eventInput.pick({ startsAt: true, hostTimeZone: true }).extend({ id: eventId });
