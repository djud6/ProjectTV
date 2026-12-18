import { expect, it } from "vitest";
import { olderFilter, olderLink } from "./pagination";

const id = "b5000000-0000-4000-8000-000000000001";
const time = "2026-12-17T15:00:00.123456+00:00";

it("preserves microseconds and uses a strict ID tie-break for equal timestamps", () => {
  const url = new URL(olderLink({ created_at: time, id }), "https://example.org");
  expect(olderFilter(url.searchParams.get("cursor")!)).toBe(
    `created_at.lt.${time},and(created_at.eq.${time},id.lt.${id})`,
  );
});

it("ignores repeated or malformed cursor fields before building a filter", () => {
  expect(olderFilter([time, id])).toBeNull();
  expect(olderFilter(`${time}|${id},read_at.is.null`)).toBeNull();
  expect(olderFilter(`bad|${id}`)).toBeNull();
  expect(olderFilter(`${time}|${id}|extra`)).toBeNull();
});
