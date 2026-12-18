import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signUp: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signUp: mocks.signUp } }) }));
vi.mock("@/lib/analytics/track", () => ({ track: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost" }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { signUp } from "./auth-actions";

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

describe("signUp spam trap", () => {
  it("creates no account when the honeypot is filled, but looks like success", async () => {
    const result = await signUp(undefined, form({ email: "bot@example.test", password: "password123", website: "http://spam" }));
    expect(result).toEqual({ message: "Check your email for a link to finish signing up." });
    expect(mocks.signUp).not.toHaveBeenCalled();
  });
  it("signs up real users", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    await signUp(undefined, form({ email: "person@example.test", password: "password123" }));
    expect(mocks.signUp).toHaveBeenCalledOnce();
  });
});
