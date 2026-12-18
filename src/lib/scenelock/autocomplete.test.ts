import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { GET } from "@/app/api/search/route";
import { search } from "@/features/search/search";

vi.mock("@/features/search/search", () => ({ search: vi.fn() }));

it("keeps autocomplete comment-free and prevents sharing a viewer's title hits", async () => {
  const hits = [{ kind: "episode" as const, href: "/shows/test/e/5", label: "S2E2: Twist", showTitle: "Test" }];
  vi.mocked(search).mockResolvedValue(hits);
  const response = await GET(new NextRequest("https://example.test/api/search?q=Twist"));
  expect(search).toHaveBeenCalledWith("Twist", { includeComments: false, limit: 8 });
  expect(await response.json()).toEqual({ hits });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});
