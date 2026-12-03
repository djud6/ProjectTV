import { beforeEach, describe, expect, it, vi } from "vitest";
import { safeNext } from "@/features/accounts/auth-schema";
import { EventDetail } from "./EventDetail";

const { redirect, notFound, createClient } = vi.hoisted(() => ({
 redirect: vi.fn((path: string) => { throw new Error(path); }),
 notFound: vi.fn(() => { throw new Error("Not found"); }),
 createClient: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect, notFound }));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("./EventControls", () => ({ EventControls: () => null }));

const token = "b2000000-0000-0000-0000-000000000003";

describe("signed-out event links", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: null } }) } });
 });

 it("returns the guest to the private invite after sign-in", async () => {
  const invite = `/events/invite/${token}`;
  await expect(EventDetail({ token })).rejects.toThrow(`/sign-in?next=${encodeURIComponent(invite)}`);
  const next = new URL(redirect.mock.calls[0][0], "http://local.invalid").searchParams.get("next");
  expect(safeNext(next)).toBe(invite);
 });

 it("rejects an invalid token before building a sign-in link", async () => {
  await expect(EventDetail({ token: "//example.com" })).rejects.toThrow("Not found");
  expect(redirect).not.toHaveBeenCalled();
 });

 it("keeps the sign-in destination for an ordinary event", async () => {
  await expect(EventDetail({ id: token })).rejects.toThrow("/sign-in");
  expect(redirect).toHaveBeenCalledWith("/sign-in");
 });
});
