# Architecture

## Stack (decided)

- **Next.js 15** (App Router) + TypeScript + Tailwind v4, deployed on **Vercel**.
- **Supabase**: Postgres, Auth, Realtime, Storage (avatars). RLS is the main enforcement point.
- `zod` for input validation, `vitest` for unit tests, pgTAP (`supabase test db`) for database tests.
- To add when needed: Sentry (errors), a transactional email provider (reminders).

## Data model

Already in `supabase/migrations/20261028000000_foundation.sql` (applies to both workstreams):

| Table / function | Purpose |
|---|---|
| `profiles` | 1:1 with `auth.users`; username, privacy flag, `role` (`user`/`creator`/`moderator`/`admin`). Users cannot change their own role. |
| `shows`, `editions`, `seasons`, `episodes` | Catalog. `episodes.episode_order` is the normalized, show-wide order SceneLock compares. `editions` are cuts/versions. |
| `viewer_progress` | One row per (user, show). No row means "not started". |
| `scenelock_can_view(viewer, show, edition, episode, seconds)` | The visibility rule. |
| `scenelock_visible(show, edition, episode, seconds)` | Same rule for `auth.uid()`; use it in RLS. |
| `blocks`, `is_blocked_between(a, b)` | Two-way block check. |
| `audit_events` | Who changed what and why (moderation, reclassification, room bans). |
| `current_app_role()`, `is_moderator()` | Role helpers for policies. |

Each workstream adds its own tables. The planned owners are listed in the workstream docs.

## SceneLock

### The rule

Content carries a **spoiler boundary**: the latest point in the show it may spoil.

```
show_id, spoiler_edition_id, spoiler_episode, spoiler_seconds
```

A viewer may see it only if all of these hold:

1. the content is `published`, **and**
2. `spoiler_episode = 0` (show-level, no episode spoilers), **or**
3. `spoiler_episode < viewer.episode_order`, **or**
4. same episode **and** (viewer marked the episode completed **or** `spoiler_seconds <=
   viewer.position_seconds`).

Additional rules:

- `spoiler_seconds IS NULL` means "spoils the whole episode", so the viewer must have completed it.
- Timestamps only compare within the **same edition**. A timestamp from another edition, or with no
  edition, is treated as whole-episode. This is the PRD's "prefer episode-level gating until cuts
  are mapped".
- No progress row, or signed out: only `spoiler_episode = 0` is visible.
- Any null/invalid boundary: denied.

The SQL function is canonical. `src/lib/scenelock/visibility.ts` (`canView`) mirrors it for code
paths outside the database. Both have matching test suites.

First-watch room chat has one explicit exception: after `accept_room_position`, the accepted
position replaces saved progress for that room's chat only. Joining never accepts; leaving and
rejoining requires fresh acceptance. The host position stays within the event episode. Rewatch
chat still requires saved progress through the whole event episode. Membership, publication and
two-way blocking remain mandatory; history and Postgres Changes use the same RLS. Chat is room-only
and must never be included in feeds, search, previews or notifications. Acceptance never changes
`viewer_progress`. Events use the previous episode's whole-episode boundary (episode 1 uses 0);
metadata uses only spoiler-free `display_code`, never episode or host-written titles.

### Where the boundary comes from

The location of a post is **not** proof it's spoiler-free. A comment on E2 can mention E10.

- Default boundary = where it was posted (episode and optional timestamp). Replies inherit the
  parent's boundary unless they declare a later one.
- Authors can raise the boundary manually ("this spoils up to E5").
- Server-side screening (Workstream A) can hold content as `pending`/`quarantined` when it looks like
  it references later episodes.
- Moderators can reclassify the boundary; every change is written to `audit_events`.
- Editing published content sends it back through screening.

### Enforcement points (every one needs a leak test)

| Surface | Mechanism | Owner |
|---|---|---|
| Comments, replies, threads | RLS on table | A |
| Search & autocomplete | Query through RLS-scoped client only; no separate unfiltered index | A |
| Episode titles / catalog cards | API returns titles only up to viewer progress (catalog RLS is public, so filter in the API) | A |
| Poll questions, options, results | RLS + per-boundary result snapshots | B |
| Event / room titles, descriptions, cards | RLS on events; previous episode boundary pinned by trigger | B |
| Live chat (incl. reconnect replay) | Realtime + RLS; see "Realtime" below | B |
| Notifications, emails, OG previews, share links | `canView()` check at send/render time | B (notifications), A (share previews of comments) |
| Feeds (following, Watch With Me) | Built from RLS-scoped queries | B |

The [cross-surface leak suite](../supabase/tests/leak_suite_test.sql) exercises these database access paths, including chat replay, under API roles. Run it with `npm run test:db`.

### Caching

Never cache personalized, boundary-filtered responses across users. When progress changes,
revalidate the viewer's cached pages (`revalidatePath`/`revalidateTag`) and have realtime clients
resubscribe.

## Realtime

Supabase Realtime **Postgres Changes** respects RLS per subscriber, so chat rows inserted into
`chat_messages` with a boundary are only delivered to participants allowed to see them. That gives
us SceneLock in chat without a custom server. For the beta's room sizes this is enough. Workstream B
owns load-testing it and choosing Broadcast + server-side filtering if it doesn't scale. Never use
Broadcast/Presence to send message *content* unless it has been filtered server-side.

Reconnect and history load go through the same RLS-scoped query, so locked messages are never
replayed.

## Auth

Email (magic link or password) plus one social provider. Middleware refreshes the session
(`src/middleware.ts`). Each feature protects its own routes. Server code gets the user from
`supabase.auth.getUser()`, never from client-sent IDs.

## Environments

- **Local:** `npm run db:start` (Docker). Seed data in `supabase/seed.sql`; see below.
- **Staging/prod:** two Supabase projects + Vercel preview/prod. Migrations are applied with
  `supabase db push` from `main` only.
- Secrets live only in `.env.local` / Vercel env. The service-role key is never exposed to the
  browser.

## Seed data

`supabase/seed.sql` loads on `npm run db:reset`. It is fictional, and its IDs are fixed so tests and
fixtures in either workstream can reference them. Add rows rather than changing these.

| What | ID | Notes |
|---|---|---|
| Show *Villa Confidential* (`villa-confidential`) | `5e000000-0000-0000-0000-000000000001` | |
| Edition Broadcast (default) / Streamer cut | `ed000000-…-000000000001` / `…002` | |
| Season 1 / Season 2 | `5ea00000-…-000000000001` / `…002` | |
| Episodes, `episode_order` 1–10 | `e9000000-…-00000000000N` (N = order in hex, so 10 is `…00a`) | S1E1–S1E5, S1 Reunion (special, order 6), S2E1–S2E4. Titles of orders 4, 5 and 6 are spoilers on purpose. |

Test users, all with password `password123`:

| Email | Username | ID | Progress |
|---|---|---|---|
| `mid@scenetalk.test` | `mid_viewer` | `a0000000-…-000000000001` | S1E3 at 23:10 (order 3, 1390 s), Broadcast |
| `fresh@scenetalk.test` | `fresh_viewer` | `a0000000-…-000000000002` | not started (no row) |
| `finished@scenetalk.test` | `finished_viewer` | `a0000000-…-000000000003` | finished order 10, Broadcast |
| `mod@scenetalk.test` | `moderator` | `a0000000-…-000000000004` | role `moderator`, not started |

## Metadata audit, 2026-12-17

Checked both layouts and all pages and handlers, including links, redirects, revalidation,
error responses and JSON.

- `/`, `/contact`, `/guidelines`, `/privacy`, `/terms`, `/sign-in`, `/sign-up`, `/auth/callback`,
  `/onboarding`, `/profile`, `/settings`, `/u/[username]`, `/c/[username]`, `/api/account/export`.
- `/shows/[slug]`, `/shows/[slug]/e/[order]`, `/comments/[id]`, `/search`, `/api/search`,
  `/notifications`, `/mod`, `/admin/catalog`, `/admin/spoiler-terms`.
- `/events`, `/events/new`, `/events/following`, `/events/invite/[token]`, `/events/[id]`,
  `/events/[id]/edit` and `/events/[id]/room`.

Event previews no longer vary with access. Profile previews omit handles, generated profile
links use IDs, and revalidation uses the route pattern. Existing username links still work.
An incoming block or failed block check renders the missing-profile page. Viewers can still
undo their own blocks. Auth return links discard free-text queries, fragments and profile handles.
Search suggestions and account exports remain scoped to the requesting viewer through RLS.
