/// <reference types="vite/client" />
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Profile from "./u/[username]/page";
import MyProfile from "./profile/page";

vi.mock("./globals.css", () => ({}));

vi.mock("server-only", () => ({}));
vi.mock("next/font/google", () => ({ Geist: () => ({}), Geist_Mono: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db }));

const viewer = "22222222-2222-4222-8222-222222222222";
const id = "11111111-1111-4111-8111-111111111111";
const locked = {
  id, username: "LOCKED_handle", title: "LOCKED_title", description: "LOCKED_description",
  body: "LOCKED_body", question: "LOCKED_question", label: "LOCKED_option",
  display_name: "LOCKED_name", bio: "LOCKED_bio", tagline: "LOCKED_tagline", term: "LOCKED_term",
  episode_order: 4, display_code: "S1E4", episode_id: id, onboarded_at: "2026-12-17",
};
const show = { title: "Public show", slug: "public-show", episodes: [locked] };
const db = {
  auth: { getUser: async () => ({ data: { user: { id: viewer } } }) },
  rpc: async () => ({ data: true }),
  from(table: string) {
    let data = table === "shows" ? show : table === "blocks" ? null : locked;
    return {
      select() { return this; },
      eq(column: string, value: string) {
        if (column === "username" && value !== locked.username) data = null;
        if (column === "id" && value !== id && value !== viewer) data = null;
        return this;
      },
      maybeSingle: async () => ({ data }),
      single: async () => ({ data }),
    };
  },
};
const params = Promise.resolve({ id, username: locked.username, slug: show.slug, order: "4", token: id });
const props = { params, searchParams: Promise.resolve({ q: "LOCKED_query" }) };
type Route = { metadata?: unknown; generateMetadata?: (input: typeof props) => Promise<unknown> };
const routes = import.meta.glob<Route>(["./**/page.tsx", "./**/layout.tsx"], { eager: true });

it.each(Object.entries(routes))("%s keeps previews independent of locked content", async (path, route) => {
  const metadata = route.generateMetadata ? await route.generateMetadata(props) : route.metadata;
  const output = JSON.stringify(metadata ?? routes["./layout.tsx"].metadata);
  expect(output).toContain("SceneTalk");
  expect(output).not.toContain("LOCKED");
  if (path === "./events/[id]/page.tsx") expect(output).not.toContain(locked.display_code);
  if (path === "./shows/[slug]/e/[order]/page.tsx") expect(output).toContain(locked.display_code);
});

it("redirects to an opaque profile ID even with an unscreened handle", async () => {
  await expect(MyProfile()).rejects.toMatchObject({ digest: expect.stringContaining(";/u/" + viewer + ";") });
});

it("renders the same unavailable profile for an incoming block and a missing handle", async () => {
  const blocked = await Profile({ params: Promise.resolve({ username: locked.username }) });
  const missing = await Profile({ params: Promise.resolve({ username: "missing" }) });
  expect(renderToStaticMarkup(blocked)).toEqual(renderToStaticMarkup(missing));
});

