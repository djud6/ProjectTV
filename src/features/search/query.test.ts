import { describe, expect, it } from "vitest";
import { escapeLike, excerpt, orFilterSafe, searchQuery } from "./query";

describe("search query helpers", () => {
  it("escapes LIKE wildcards", () => {
    expect(escapeLike("100%_a\\b")).toBe("100\\%\\_a\\\\b");
  });

  it("strips characters that would change a PostgREST or= filter", () => {
    expect(orFilterSafe('villa,title.eq.(x)"')).toBe("villa title.eq. x");
  });

  it("validates length", () => {
    expect(searchQuery.safeParse(" a ").success).toBe(false);
    expect(searchQuery.safeParse("villa").success).toBe(true);
    expect(searchQuery.safeParse("x".repeat(101)).success).toBe(false);
  });

  it("excerpts around the match", () => {
    const text = `${"a".repeat(100)} pool scene ${"b".repeat(100)}`;
    const e = excerpt(text, "POOL", 10);
    expect(e).toContain("pool");
    expect(e.startsWith("…")).toBe(true);
    expect(e.endsWith("…")).toBe(true);
  });
});
