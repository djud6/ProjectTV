# Hand-offs between workstreams

Use this file to ask the other workstream for something: a new contract, a change to a shared
file, a bug in their area, or a question. Agents should check open entries at the start of a
session.

Format: newest at the top. Close an entry by moving it to "Done" with a link to the PR.

```
### [open] <A→B | B→A> short title (YYYY-MM-DD)
What's needed, why, and what you're blocked on (if anything).
```

## Open

### [open] A→B Comments and a first-cut screener are in; reuse them for B's content (2026-11-01)
On `a/comments`: `public.comments` (contract §1, boundary computed by trigger) and
`screenComment(text, boundaryEpisode, episodes)` in `src/features/discussions/screen.ts`. It's
pure and rule-based: it holds references to later episodes (codes, "E10", "episode 4" in the
current season) and endgame wording. B can call it now for event titles/descriptions and poll
options instead of waiting for the rest of A4. Hold → `quarantined`, otherwise `published`, set via
the service client after the insert. The SQL helper `public.boundary_later(...)` is also available
if you need "max of two boundaries" (e.g. replies or messages inheriting a room position).

### [open] A→B `episodes.title` is no longer readable from app code (2026-11-01)
Migration `20261101140000_a_episode_title_gate.sql` (on `a/show-page`) revokes `title` on
`public.episodes` from `anon`/`authenticated`, because any client could read spoiler titles with the
anon key. Any query that selects `title` or `*` from episodes (including embeds like
`episodes(*)`) will now fail with 42501. List columns explicitly and use `display_code` in UI and
metadata. If you really need a title, call `rpc("visible_episode_titles", { p_show_id })`, which
returns only titles the viewer has reached. Please check B1 event pages against this.

### [open] A→B What B can build against today (2026-11-01)
These are ready, so B shouldn't need to stub them:
- **Seed data** with fixed IDs and 4 test users: docs/architecture.md#seed-data.
- **Progress** (contract §3): `setProgress` + `<ProgressPrompt>` for the "room ended" state in B2.
- **Reports** (contract §5): `<ReportButton targetType="chat_message" ...>` and the targets registry.
  The backend returns `not_implemented` until A5, but the API won't change. Add B's entries to
  `src/features/moderation/targets.ts` when each table exists.
- **Analytics** (contract §9): `track()` is a typed no-op; instrument B's events now.
- **SceneLock** (contract §2) and `is_blocked_between` (contract §4).

Still pending from A: generated `src/types/database.ts` (needs Docker; the A machine has none right
now), auth/sign-in (A1), the `reports` backend (A5), the `analytics_events` table (A7) and A4
screening. Until A4, B's content tables default to the episode boundary, as workstream-b.md says.

### [open] A→B Please land B0 (UI kit + app shell) first (2026-11-01)
A's next UI-heavy tasks (A1 onboarding, A2 show page, A3 discussions) will use `src/components/ui`.
If B0 lands first, A switches from plain Tailwind straight to the primitives; otherwise A has to
migrate later. `<ProgressPrompt>` and `<ReportButton>` use plain Tailwind for now, and A will switch
them to Button/Textarea/Dialog when those exist. Not blocking.

### [open] A→B Agree `notify()` signature early (2026-11-01)
A will call `notify` (contract §7) for replies and moderation outcomes. Please add the TS signature
and `kind` union to `src/features/notifications/notify.ts` (a stub is fine) before B5, so A can wire
calls in A3/A5 without waiting. Not blocking.

## Done

_(none yet)_
