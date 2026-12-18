import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), setProgress: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("../progress/actions", () => ({ setProgress: mocks.setProgress }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
import { completeOnboarding } from "./onboarding-actions";

function database({ signedIn = true, progressError = false, usernameError = false } = {}) {
  const update = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: usernameError ? { code: "23505" } : null }) }));
  const from = vi.fn((table: string) => {
    if (table === "profiles") return {
      select: () => ({
        eq: () => ({ single: async () => ({ data: { onboarded_at: null }, error: null }) }),
        ilike: () => ({ neq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      }), update,
    };
    return { delete: () => ({ eq: async () => ({ error: null }) }), insert: async () => ({ error: null }) };
  });
  mocks.createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: signedIn ? { id: "viewer" } : null } }) }, from });
  mocks.setProgress.mockResolvedValue({ ok: !progressError });
  return { update, from };
}
const input = { username: "viewer", birthDate: "1990-05-01", confirmed: true, shows: [{ showId: "11111111-1111-4111-8111-111111111111", editionId: null, episode: 0 }] };
describe("completeOnboarding", () => {
  beforeEach(() => vi.clearAllMocks());
  it("refuses unconfirmed requests before accessing the database", async () => {
    expect(await completeOnboarding({ ...input, confirmed: false })).toHaveProperty("error");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("requires authentication and performs no writes when signed out", async () => {
    const db = database({ signedIn: false });
    expect(await completeOnboarding(input)).toHaveProperty("error");
    expect(db.from).not.toHaveBeenCalled();
    expect(mocks.setProgress).not.toHaveBeenCalled();
  });
  it("does not mark onboarding complete after a failed progress save", async () => {
    const db = database({ progressError: true });
    expect(await completeOnboarding(input)).toHaveProperty("error");
    expect(db.update).not.toHaveBeenCalled();
  });
  it("saves confirmed not-started progress and marks completion", async () => {
    const db = database();
    expect(await completeOnboarding(input)).toEqual({ complete: true });
    expect(mocks.setProgress).toHaveBeenCalledWith(expect.objectContaining({ episode: 0, positionSeconds: 0, episodeCompleted: false }));
    expect(db.update).toHaveBeenCalledWith(expect.objectContaining({ username: "viewer", onboarded_at: expect.any(String) }));
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
  it("handles a concurrent username claim without reporting completion", async () => {
    database({ usernameError: true });
    expect(await completeOnboarding(input)).toEqual({ error: "That username is taken. Choose another." });
  });
});
