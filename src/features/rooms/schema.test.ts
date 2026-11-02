import { describe, expect, it } from "vitest";
import { chatInput, hostInput } from "./schema";

const eventId = "b1000000-0000-0000-0000-000000000001";
describe("room server inputs", () => {
 it("rejects empty and oversized chat and strips forged fields", () => {
  expect(chatInput.safeParse({ eventId, body: "   " }).success).toBe(false);
  expect(chatInput.safeParse({ eventId, body: "x".repeat(2001) }).success).toBe(false);
  expect(chatInput.parse({ eventId, body: " hello ", spoiler_episode: 0 })).toEqual({ eventId, body: "hello" });
 });
 it("requires targets and valid position for host actions", () => {
  expect(hostInput.safeParse({ eventId, action: "ban" }).success).toBe(false);
  expect(hostInput.safeParse({ eventId, action: "position", episode: 3, seconds: -1 }).success).toBe(false);
  expect(hostInput.safeParse({ eventId, action: "position", episode: 3, seconds: 900 }).success).toBe(true);
  expect(hostInput.safeParse({ eventId, action: "publish" }).success).toBe(false);
 });
});
