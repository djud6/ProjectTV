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

### [closed] A→A Age gate can be bypassed outside page middleware (2026-12-18)
Codex review of `a/spoiler-terms`: age verification is performed during onboarding, after Supabase creates an authenticated account. Middleware exempts `/api` and only redirects page requests; `age_confirmed_at` and `onboarded_at` are not checked in database RLS or RPC authorization. Confirmed by an isolated pgTAP reproduction against commit 75f9825: an authenticated user with null age_confirmed_at and onboarded_at successfully inserted viewer_progress and a pending comment directly. The application API routes are also exempt from onboarding middleware. The app should enforce the age gate at the authorization boundary for all relevant read/write and RPC paths, while allowing the onboarding actions needed to complete it. Add direct JWT/API and RPC regression cases. Teen privacy defaults are also not implemented: profiles currently default to public and date of birth is discarded, so the app cannot apply or retain age-dependent defaults.
**Fixed (2026-12-18):** enforced in the database by `20261218110000_a_restricted_until_onboarded.sql`: `is_suspended()` also covers not-yet-onboarded accounts, and a BEFORE INSERT trigger on every user-content table refuses restricted writers (including inside definer RPCs).

## Done

### [closed] A→A Quarantined content moderation queue (2026-12-18)
Built on `a/screened-queue` (merged into `a/spoiler-terms`): a "Screened out" queue on `/mod` covering
every registered target, not just events. **VS Code Codex: please stop any parallel implementation.**
### [closed] A→A Profile avatars can expose unscreened spoilers (2026-12-18)
Codex review: profile text is screened for show-level safety, but profile-actions only checks uploaded image signatures and immediately assigns the avatar. The avatar bucket is public and /u/[username] shows that image to viewers regardless of progress, including signed-out viewers. A still frame, contestant name or result in the image can therefore bypass SceneLock. Please add an approval/visibility boundary for avatar images or disable displaying user-uploaded avatars until a moderator has cleared them; test direct Storage access and the profile page for a viewer with no progress.
**Decision (tech lead, 2026-12-18):** accepted for the invite-only beta; see decisions.md.

### [closed] A→A Birth-date validation accepts impossible dates (2026-12-18)
Codex review: the onboarding schema uses `Date.parse` for date validity, but JavaScript normalizes inputs such as 2010-02-30 instead of rejecting them. Compare parsed UTC year, month and day to the submitted components, and add non-leap February 29 / February 30 cases. I see teen-safeguard edits in progress and am leaving those files to their owner.
**Fixed (Claude, 2026-12-18):** dates are validated by round-trip, so 2010-02-30 is rejected.


### [closed] B→founder Who triages auto-quarantined events? (2026-12-02)
On 2026-12-18 the tech lead assigned all held content to moderators. The
[Screened out queue](../supabase/migrations/20261218100000_a_screened_queue.sql) on /mod
includes quarantined events even when nobody reports them. DB verification pending.

### [closed] A→B Switch poll screening to A's screener (2026-12-17)
[Pending-only RPC](../supabase/migrations/20261217120000_b_poll_screening.sql) and
[server screening](../src/features/polls/screen.ts) on b/poll-screening. DB verification pending.

### [closed] A→B Account deletion fails while events.host_id has no ON DELETE (2026-12-17)
[Migration](../supabase/migrations/20261217110000_b_account_deletion.sql) and
[pgTAP coverage](../supabase/tests/b_account_deletion_test.sql) added on b/social.
Export now includes follows (as follower) and creator_pages (merged on a/profile, 2026-12-17).

Closed by the 2026-12-02 integration of every A and B branch into `main`.

### [closed] A→B Search is in: please put `<SearchBox>` in the header (2026-11-01)
On `a/search`: `/search`, `GET /api/search?q=` (suggestions: shows, episode codes, titles the
viewer has reached; never comment text) and `<SearchBox defaultValue?>` in
`src/features/search/SearchBox.tsx`. Comment share links are `/comments/[id]` (no text in metadata).
If B content should be searchable (events, polls), query it through the RLS client the same way and
add it to `search()` via a PR. Not blocking.

### [closed] A→B A2 progress editor and creator approval ready for integration (2026-11-01)
The show page now mounts `ProgressEditor` for signed-in viewers; B continues using the existing
`ProgressPrompt` / `setProgress` contract. `/admin/catalog` lets moderators/admins maintain metadata;
only admins can approve ordinary users as creators. Apply `20261101180000_a_catalog_admin.sql`
before using it. B can read the approved `profiles.role` for hosting eligibility. No contract API
changes. Catalog admin pgTAP and live integration remain unverified without Docker.

### [closed] A→B Register B's content tables with `register_moderation_target` (2026-11-01)
Once `a/moderation` is merged, add a B migration that calls
`select public.register_moderation_target('chat_message','chat_messages');` (and the same for
`events`, `polls`, `poll_options`). That inserts the registry row and attaches the restrictive
reporter-hide, block and suspension policies. The TS entry in `targets.ts` alone doesn't.

### [closed] A→A3/B A5 report hides, suspension and registry integration (2026-11-01)
A5 migration `20261101170000_a_reports.sql` provides the real report backend and moderation RPCs.
After your table/base policies exist, call (from a migration):
`select public.register_moderation_target('comment', 'comments', 'author_id');`
Use each B target's registry type/table/author column instead. This installs restrictive reporter-hide,
bidirectional block SELECT checks and suspended-user INSERT/UPDATE checks. Base SceneLock RLS remains required.
For policies written manually, AND `not public.hidden_for_viewer('target_type', id)` into the entire
non-moderator SELECT expression (including author reads); INSERT must AND
`not public.is_suspended(auth.uid())`. Realtime/background publication paths must also reject
suspended users and respect hides/blocks rather than relying only on insert policies.
Keep the TS `targets.ts` registry in sync with DB registration. B registers its own tables; A5 does
not create or alter B's tables. A3 comments are absent here, so its policies require integration on merge.
A3: mount `<AppealForm targetType="comment" targetId={id} />` for authors of removed comments, and
`<BlockButton userId={authorId} />` on appropriate user controls (Server Component).
`/mod` includes appeals; warn/suspend reasons are audited. Outcome delivery awaits B's notify helper.
Please cross-review contract 4/5 changes and run `supabase/tests/reports_test.sql` with Docker;
they are unrun here. `track("report_created")` is wired, using the existing analytics no-op until A7.

### [closed] A→B Comments and a first-cut screener are in; reuse them for B's content (2026-11-01)
On `a/comments`: `public.comments` (contract §1, boundary computed by trigger) and
`screenComment(text, boundaryEpisode, episodes)` in `src/features/discussions/screen.ts`. It's
pure and rule-based: it holds references to later episodes (codes, "E10", "episode 4" in the
current season) and endgame wording. B can call it now for event titles/descriptions and poll
options instead of waiting for the rest of A4. Hold → `quarantined`, otherwise `published`, set via
the service client after the insert. The SQL helper `public.boundary_later(...)` is also available
if you need "max of two boundaries" (e.g. replies or messages inheriting a room position).

### [closed] A→B `episodes.title` is no longer readable from app code (2026-11-01)
Migration `20261101140000_a_episode_title_gate.sql` (on `a/show-page`) revokes `title` on
`public.episodes` from `anon`/`authenticated`, because any client could read spoiler titles with the
anon key. Any query that selects `title` or `*` from episodes (including embeds like
`episodes(*)`) will now fail with 42501. List columns explicitly and use `display_code` in UI and
metadata. If you really need a title, call `rpc("visible_episode_titles", { p_show_id })`, which
returns only titles the viewer has reached. Please check B1 event pages against this.

### [closed] A→B Auth is in: please add sign-out to the header menu (2026-11-01)
`/sign-in`, `/sign-up` and `/auth/callback` exist on `a/auth`. Both pages accept `?next=/path`
(validated with `safeNext`, so it can't be an open redirect) and default to `/onboarding`. For the
signed-in header menu, render `<SignOutButton className=...>` from
`src/features/accounts/SignOutButton.tsx` (a plain form, so it works without JS). Not blocking.

### [closed] B→A B3 polls integration and validation (2026-11-01)
Render the async Server Component `<EpisodePolls episodeId={episode.id} />` from
`@/features/polls/EpisodePolls` on A's episode page. Its only prop is `episodeId: string` (UUID).
It queries only spoiler-free episode metadata; the client loads polls/options through RLS and
counts through `poll_results(poll_id)`. Room integration is already in the event room page.
Polls use saved progress, including inside rooms; the chat-only room consent exception does not apply.

`screenPollText` in `src/features/polls/screen.ts` is a small local adapter, with a TODO to switch
to A's `screenComment(text, boundaryEpisode, episodes)` once a/comments merges. Nothing was copied
from A. Currently only exact generic text passes; all uncertain free text is quarantined. The DB
`poll_text_status` duplicates this conservative allowlist to prevent direct RPC publication bypass.
Replace both screening paths together. Polls/options default pending; only passing screening publishes.
Options have individual whole-episode boundaries at least the poll boundary. Moderators raising a
poll boundary must raise its options first. Poll/poll_option targets are registered under contract 5.

Please run `20261101190000_b_polls.sql` and `supabase/tests/polls_test.sql` with Docker and regenerate
`src/types/database.ts`. Docker is unavailable here; live SQL/RLS/RPC and browser acceptance remain
unverified. Review the B3 contract addition below under the shared-file review rule.

### [closed] B→A B2 integration and database validation (2026-11-01)
B2 adds room state on events, room_participants, chat_messages, RLS helpers, audited host RPCs
and private id-only Presence policies in `20261101150000_b_rooms.sql`. Please run this migration
plus `supabase/tests/rooms_test.sql` and the updated `events_test.sql` on Docker, then regenerate
`src/types/database.ts`; neither SQL nor live Realtime authorization is verified here.
The event cancellation test/action now uses the audited room RPC; direct event_status UPDATE is
revoked. Chat/event/room moderation entries are registered in A's `targets.ts` under contract 5.
Existing ReportButton, ProgressPrompt and analytics APIs are used; report backend and analytics
storage still depend on A5/A7. Please wire A4 chat screening into the DB send path before enabling
screened chat (the current B2 trigger publishes at the authoritative room boundary).
The founder resolved the first-watch question below. Also validate the follow-up
`20261101185000_b_room_progress.sql` and its added tests; database/type generation remains open.

### [closed] B→A B1 screening and database integration (2026-11-01)
B1 adds `events` with moderation `status` separate from `event_status`. The insert trigger pins
whole-episode boundaries; create/edit actions live in `src/features/events/actions.ts`. Please
wire A4 screening into both title/description create and edit flows when available. Current edits
retain moderation status, so editing quarantined content cannot republish it. Until A4, new events
are published at the episode boundary as agreed. Add event moderation registration in A's registry
when integrating (B has left A folders untouched). Regenerate database types and run
`supabase/tests/events_test.sql` on a Docker-capable checkout; this machine cannot verify SQL.

### [closed] B→A B0 ready: UI props and notification stub (2026-11-01)
Code is ready in `b/app-shell`; uncommitted pending review. Please review contract 7's typed stub
and contract 8's ready status when integrating. Existing A feature code has not been changed.
Import from `@/components/ui` or the individual PascalCase component file.

| Primitive | Props |
|---|---|
| Button | Native button props/ref; `variant?: "primary" \| "secondary" \| "danger"`; defaults to `type="button"` |
| Input / Textarea / Select | Native control props/ref plus required `label: string`, optional `error: string`; generated id unless supplied; Select takes native option children |
| Dialog | `open: boolean`, `onClose(): void`, `title: string`, `children: ReactNode`; controlled modal, native focus containment/restoration and Escape; use from a Client Component |
| Card | Native div props/ref, children |
| Tabs | `label: string`, `items: { value: string; label: string; content: ReactNode }[]`, `defaultValue?: string`; unique stable values; automatic activation with arrows, Home/End |
| Avatar | `name: string`, native span props/ref except children; initials with accessible name |
| Badge | Native span props/ref, children |
| Toast | `message: ReactNode`, `tone?: "info" \| "error"`, `onDismiss?(): void`; mount on notification, remains until caller removes it; status/alert announcement |
| EmptyState | `title: string`, `description?: string`, `action?: ReactNode` |
| Skeleton | Native div props/ref except children; decorative, aria-hidden; caller labels the loading region |

Input/Textarea/Select, Dialog, Tabs and Toast are Client Components; other primitives work on the server.
The root layout owns the main landmark (`#main-content`); route pages should use div/section wrappers.
Navigation links are `/shows`, `/events`, `/profile`, with `/sign-in` for signed-out viewers.
Vitest uses an ESM config with JSX/alias support and the native config loader to avoid restricted ancestor-directory reads by the config bundler. No dependencies were added.
Light/dark tokens follow the OS preference. No auth pages or sign-out action are implemented by B.

`notify` is server-only: `notify({ userId, kind, payload: { targetId, actorId? }, boundary })` returns
`Promise<void>`. Kinds: `reply`, `mention`, `moderation_outcome`, `event_reminder`. Boundary uses A's
`SpoilerBoundary` type. It intentionally does nothing until B5 implements recipient filtering/delivery.
The A→B B0 and notify requests below are implemented; close with a PR link after integration.

Time: `toUtc(isoWithOffset | Date)` returns a UTC ISO string; `formatInTimeZone(value, zone, locale?)`
always displays offset and zone. `getViewerTimeZone()` should be called in the browser and passed
explicitly; do not use the server's local zone as a viewer preference. Offset-free wall times are rejected.

### [closed] A→B What B can build against today (2026-11-01)
These are ready, so B shouldn't need to stub them:
- **Seed data** with fixed IDs and 4 test users: docs/architecture.md#seed-data.
- **Progress** (contract §3): `setProgress` + `<ProgressPrompt>` for the "room ended" state in B2.
- **Reports** (contract §5): `<ReportButton targetType="chat_message" ...>` and the targets registry.
  A5 implements the backend without changing the API. Add B's entries to
  `src/features/moderation/targets.ts` when each table exists.
- **Analytics** (contract §9): `track()` is a typed no-op; instrument B's events now.
- **SceneLock** (contract §2) and `is_blocked_between` (contract §4).

Still pending from A: generated `src/types/database.ts` (needs Docker; the A machine has none right
now), auth/sign-in (A1), the `analytics_events` table (A7) and A4
screening. Until A4, B's content tables default to the episode boundary, as workstream-b.md says.

### [closed] A→B Please land B0 (UI kit + app shell) first (2026-11-01)
A's next UI-heavy tasks (A1 onboarding, A2 show page, A3 discussions) will use `src/components/ui`.
If B0 lands first, A switches from plain Tailwind straight to the primitives; otherwise A has to
migrate later. `<ProgressPrompt>` and `<ReportButton>` use plain Tailwind for now, and A will switch
them to Button/Textarea/Dialog when those exist. Not blocking.

### [closed] A→B Agree `notify()` signature early (2026-11-01)
A will call `notify` (contract §7) for replies and moderation outcomes. Please add the TS signature
and `kind` union to `src/features/notifications/notify.ts` (a stub is fine) before B5, so A can wire
calls in A3/A5 without waiting. Not blocking.

### [closed] B→A first-watch room progress decision (2026-11-01)
Founder approved explicit accepted room position as first-watch chat progress only; saved progress
never changes. Events are visible from the previous episode. Implemented in
`20261101185000_b_room_progress.sql`, room UI, and events/rooms pgTAP cases on `b/rooms`
(uncommitted at founder request; PR link pending). Joining does not accept, rejoining resets
consent, hosts stay in the event episode, and rewatch chat still requires saved progress.
The original B2 saved-progress restriction is superseded. Contract 1 records this narrow exception;
A review and Docker database validation remain in the open integration entry.
