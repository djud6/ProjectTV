import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Header } from "./Header";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));

describe("server-authenticated shell", () => {
  it("offers sign-in and all mobile/desktop navigation to a signed-out viewer", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    const html = renderToStaticMarkup(await Header());
    expect(html).toContain('href="/sign-in"');
    for (const href of ["/shows", "/events", "/profile"]) expect(html).toContain(`href="${href}"`);
    expect(html).toContain('aria-label="Main navigation"');
    expect(html).not.toContain("My account");
  });
  it("offers an account link without exposing user identity or metadata", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "private-id", email: "private@example.test", user_metadata: { bio: "locked spoiler" } } }, error: null });
    const html = renderToStaticMarkup(await Header());
    expect(html).toContain("My account");
    expect(html).not.toContain("/sign-in");
    for (const secret of ["private-id", "private@example.test", "locked spoiler"]) expect(html).not.toContain(secret);
  });
  it("treats an auth error as signed out", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "unverified" } }, error: { message: "expired" } });
    expect(renderToStaticMarkup(await Header())).toContain('href="/sign-in"');
  });
});
