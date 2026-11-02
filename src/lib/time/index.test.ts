import { describe, expect, it } from "vitest";
import { formatInTimeZone, getViewerTimeZone, toUtc } from "./index";

describe("UTC storage", () => {
  it("normalizes explicit offsets and preserves the instant", () => {
    expect(toUtc("2026-11-01T01:30:00-04:00")).toBe("2026-11-01T05:30:00.000Z");
    expect(toUtc(new Date("2026-11-01T06:30:00Z"))).toBe("2026-11-01T06:30:00.000Z");
  });
  it("rejects ambiguous local input and invalid instants", () => {
    for (const value of ["2026-11-01T01:30:00", "2026-11-01", "invalidZ", new Date(NaN)]) {
      expect(() => toUtc(value)).toThrow(RangeError);
    }
  });
});

describe("viewer-zone rendering", () => {
  it("distinguishes the repeated hour when DST ends", () => {
    const first = formatInTimeZone("2026-11-01T05:30:00Z", "America/New_York");
    const second = formatInTimeZone("2026-11-01T06:30:00Z", "America/New_York");
    expect(first).toContain("1:30 AM GMT-4");
    expect(second).toContain("1:30 AM GMT-5");
    expect(first).toContain("(America/New_York)");
  });
  it("skips the missing hour when DST begins", () => {
    expect(formatInTimeZone("2026-03-08T07:30:00Z", "America/New_York")).toContain("3:30 AM GMT-4");
  });
  it("handles date rollover and fractional offsets", () => {
    expect(formatInTimeZone("2026-01-01T23:30:00Z", "Asia/Kolkata")).toBe("Jan 2, 2026, 5:00 AM GMT+5:30 (Asia/Kolkata)");
    expect(formatInTimeZone("2026-01-01T00:00:00Z", "UTC")).toContain("(UTC)");
  });
  it("rejects missing or invalid zones", () => {
    expect(() => formatInTimeZone("2026-01-01T00:00:00Z", "")).toThrow(RangeError);
    expect(() => formatInTimeZone("2026-01-01T00:00:00Z", "Mars/Olympus")).toThrow(RangeError);
    expect(getViewerTimeZone()).toBeTruthy();
  });
});
