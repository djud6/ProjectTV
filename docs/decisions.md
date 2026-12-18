# Decisions & open questions

Append new decisions at the bottom of their section with the date and who made them. If you reverse
a decision, strike it through and add the new one; don't delete history.

## Decided

| Date | Decision | Why |
|---|---|---|
| 2026-10-28 | Stack: Next.js 15 + TypeScript + Tailwind, Supabase (Postgres/Auth/Realtime/Storage), Vercel | Suggested by the PRD. RLS lets SceneLock be enforced in the database. |
| 2026-10-28 | Work split into two **vertical** workstreams (A: Content & Safety, B: Live & Social) | Each developer owns features end to end, so there are fewer hand-offs. Interfaces are in contracts.md. |
| 2026-10-28 | Both developers may use Claude Code or Codex. `AGENTS.md` is canonical; `CLAUDE.md` imports it. | One source of truth for both agents. |
| 2026-10-28 | SceneLock is a SQL function used in RLS; `canView` in TS mirrors it | The database enforces it on every query, including realtime. |
| 2026-10-28 | No progress row = "not started" = only show-level (episode 0) content visible. Signed out is the same. | Deny by default. |
| 2026-10-28 | Timestamps are only compared within the same edition; otherwise the episode is treated as whole | The PRD prefers episode-level gating until cuts are mapped. |
| 2026-10-28 | Proposed: **episode-level progress is the default UX**, and timestamps are optional per post/room. Full timestamp precision only for curated editions. | Answers the PRD's open question pragmatically. Founder to confirm. |
| 2026-10-28 | Creators are approved manually during the beta (admin sets role) | Recommended in the PRD. |
| 2026-10-28 | Planning dates are aspirational; scope is cut before safety | Founder guidance. |
| 2026-11-01 | Episode titles are gated in the database: `episodes.title` is not granted to `anon`/`authenticated`, and `visible_episode_titles(show)` returns titles up to and including the viewer's current episode (A) | The catalog is world-readable, so "the API layer decides" let any client fetch every title with the anon key. The current episode's title counts as seen. |
| 2026-11-01 | B: B0 uses native controls and modal dialog, persistent mobile navigation, and OS light/dark tokens without new dependencies. Time storage requires an explicit offset and display requires an explicit viewer zone. | Native keyboard/focus behavior and unambiguous DST instants; avoid server-local time assumptions. |
| 2026-11-01 | B: notification contract stub accepts typed kinds, ID-only payloads and A's SpoilerBoundary; performs no delivery until B5. | A can wire calls now without introducing an unchecked content delivery path. |
| 2026-11-01 | B: Events use contract `status` for moderation and `event_status` for scheduled/live/ended/cancelled. Episode boundaries are assigned by an insert trigger; episode changes are disallowed. | Lifecycle changes must not publish quarantined content; clients cannot lower the provisional whole-episode boundary. |
| 2026-11-01 | B: Private events are readable by host/moderators, or SceneLock-safe unblocked RSVP members. Authenticated invite holders use `event_by_invite`; tokens are excluded from ordinary column grants and only hosts can retrieve them. `rsvp_event` checks token/membership, publication, SceneLock and two-way blocking under a row lock. | No private discovery or token enumeration; invite access never bypasses progress or blocks. RSVP membership persists after following an invite; capacity is serialized. RSVP is not attendance. |
| 2026-11-01 | B: Until A4, events insert as published at their episode's whole-episode boundary. Rewatch events have a warning and are excluded from the public calendar. | Implements the provisional B1 contract without advancing user progress or mixing rewatches into protected feeds. |
| 2026-11-01 (founder) | In first-watch rooms, an explicitly accepted room position acts as the viewer's progress for that room's chat only; saved progress never changes. Events are visible from the previous episode. | Explicit room consent enables first-watch parties. Supersedes the saved-progress restriction in the original B2 note below. |
| 2026-12-02 (integration review) | Apply A's comment screener to pending event text. Previously published events return to pending and can be screened by saving them again. | Events open to viewers one episode early and older rows had no screening guarantee. |
| 2026-12-17 | A1: minimum age is **13** (provisional, pending the founder's answer to the open question). Onboarding asks for a date of birth, checks it on the server and stores only `age_confirmed_at`, never the date. | Covers email and social sign-ups in one place; storing no birth date minimises personal data. Change `minimumAge` in `onboarding-schema.ts` if the founder picks higher. |
| 2026-12-17 | A1: profile display name and bio must pass the spoiler screener at boundary 0 (no episode references or results wording) and are written only by the settings action. Avatars are storage paths, not URLs. Private profiles hide favourites and recent comments on the profile page from non-followers; comments still appear in episode threads. Account deletion blanks comment text (threads keep their shape) and deletes everything else. | Profile text has no spoiler boundary and is shown to everyone. Hiding a private user's comments from threads would break discussions. |
| 2026-12-17 (Workstream B) | Store one follow per directed pair. Private requests start pending, only the recipient can accept, and decline or cancellation deletes the row. Blocking deletes both directions. | Only accepted follows grant access or populate feeds. Unblocking never restores past access. |
| 2026-12-17 (Workstream B) | On host deletion, cancel upcoming parties and end any still-open rooms whose start time has passed. Preserve ended and cancelled events. | Only terminal events can have a null host, so room actions always require an identifiable host. |
| 2026-12-17 (Workstream B) | Store IDs and spoiler boundaries for in-app alerts. Tie reminder opt-ins to RSVPs and recheck published targets on delivery and read. | Removing an RSVP cancels its reminder. Progress rollback, blocks and moderation can hide previously delivered alerts. |
| 2026-12-17 | A7 security pass: `scenelock_can_view` is no longer executable by `anon`/`authenticated`; clients use `scenelock_visible`, now SECURITY DEFINER (answers for `auth.uid()` only). The rule and the SceneLock suite are unchanged. **Needs B's review** (shared SceneLock function). Security headers + basic CSP in `next.config.ts`. | The open function let anyone binary-search another user's viewing progress. Follow-ups: `is_blocked_between(a,b)` and `is_suspended(uid)` are still callable for arbitrary users (reveal block/suspension status); tightening them needs every policy call site checked. |
| 2026-12-17 | `is_blocked_between(a,b)` and `is_suspended(uid)` refuse calls made in an API role (`anon`/`authenticated`) about other people (42501); own pairs, moderators, service role and jobs unchanged. **Needs B's review** (shared foundation function). Screener text is NFKC-normalised. | Closes the block/suspension-status oracles noted in the security pass. Every policy passes the caller as one side; the full suite and leak suite pass. |
| 2026-12-17 | B tracks reminder delivery against the scheduled start captured by the worker. | A late delivery for an earlier start cannot suppress the rescheduled reminder. |
| 2026-12-17 | Founder direction: use TikTok as the reference for open product-policy questions (13+ minimum, age-based teen privacy defaults, regional differences). | Recorded from the integrate checkout. |
| 2026-12-18 | Tech lead: minimum age **13**. Under-16 accounts start private; under-18s get `minor_until` (first of the month after their 18th birthday; no birth date stored) and can't be approved as creators, so they can't host public events. | TikTok model, minimal data. Supersedes the provisional 13 above. Regional rules (e.g. 16 for some EU countries) to revisit before opening beyond invite-only. |
| 2026-12-18 | Tech lead: moderators triage everything the screener holds, via a "Screened out" queue in `/mod`. | Closes "who triages auto-quarantined events?"; quarantined content was otherwise invisible to everyone. |
| 2026-12-18 | Tech lead: reminders are **in-app only** for the beta; no email provider. | Avoids a vendor and spoiler-safe subject handling until there's demand; revisit after the beta. |
| 2026-12-18 | Tech lead: load-test target **50 concurrent users per room, up to 10 rooms**. | Invite-only beta; well above expected watch-party size. Raise before public launch. |
| 2026-12-18 | Tech lead: the uncommitted A2 re-implementation in the main checkout (`a/onboarding`, stale base) is superseded by main's reviewed A2 and the combined branch; don't merge it. | Avoid two diverging show pages/title gates; the combined branch has the stricter title fix. |
| 2026-12-18 | Tech lead: integrate via a **pull request** from the combined branch, not a direct push. | AGENTS.md requires the other developer's review for shared SceneLock/foundation changes (two are in this batch). |
| 2026-12-18 | Policy pages stay **draft** until the founder supplies the text; launch is blocked on it. | Engineering shouldn't author legal terms. |
| 2026-12-18 | Tech lead: **Google** is the only social sign-in for the beta (`NEXT_PUBLIC_AUTH_PROVIDERS=google`), alongside email. Needs the founder's Google OAuth client. | Covers most invitees with one provider to configure and support. |
| 2026-12-18 | Tech lead: the beta catalog is **hand-entered** through `/admin/catalog`; no TMDB/TVmaze import. | A handful of reality shows; avoids API licence/attribution work before it's needed. |
| 2026-12-18 | Tech lead: profile avatars are not screened (images can't be checked by the rule-based screener). Accepted for the invite-only beta: profiles are reportable and moderators can remove them. | Revisit (image moderation or avatar review) before public launch. |
| 2026-12-18 | Tech lead: age gate is enforced in onboarding, server-written profile columns and middleware (pages and Server Actions). ~~Direct API writes are a known gap.~~ Closed the same day in the database: not-yet-onboarded accounts are restricted like suspended ones (`20261218110000`). | Triggers enforce it inside definer RPCs too, without rewriting them. |

## Design notes

### A1 onboarding (2026-11-01)
Favourites are private catalog preferences in `favourite_shows`. `/onboarding` saves progress only
after explicit confirmation through `setProgress`, then saves favourites and sets `onboarded_at`
last. Saves are retryable rather than transactional; failures leave onboarding incomplete and
disclose possible partial progress saves. Episode selectors request codes only, never episode
titles. Successful setup returns home.

### A2 catalog administration (2026-11-01)
Catalog administration uses validated JSON records in `/admin/catalog` and the plain Node ESM
importer (see catalog-import.md). Catalog changes and creator approval have atomic audit events via
service-only RPCs. Per-record attribution inherits the show's source for older writers. Episode
titles remain write-only in admin forms; listings never select titles. Edition switches within an
unfinished episode require confirmation because they can unlock different timestamp discussions.

### A5 reports and moderation (2026-11-01)
10 reports/hour per reporter; 3 distinct open spoiler reports quarantine published content.
Persistent per-reporter hides and restrictive content policies prevent author-policy bypasses.
Migration-only target registration installs hide/block and suspended INSERT policies. Moderator-only
RPC previews may bypass SceneLock for review. Warnings are audited; delivery awaits notifications.

### B2 room design (2026-11-01, Workstream B)
Room position lives on events (edition, episode and seconds), starts at the event episode at 00:00,
and advances monotonically through a host RPC. Originally, each participant explicitly accepted the
current position on join or with an opt-in button; accepting never updates viewer_progress.
Originally, chat reads required both ordinary SceneLock visibility and the participant's accepted
room position. This original conservative model (superseded by the founder decision above) did not
unlock content beyond saved progress. Rewatch messages retain the whole event boundary.

Use Postgres Changes for chat INSERT notifications, with database RLS filtering; never Broadcast
message bodies. Presence carries user ids only and is advisory, never an authorization source.
On subscribe/reconnect and periodically, replace history with an RLS-scoped bounded query; no
cached replay across reconnects, and clear history while disconnected. Refresh membership and
lifecycle too, so removals, blocks and moderation invalidate previously displayed messages.
DB limits: 1 to 2000 characters after trimming, at least one second between a user's messages and
at most 20 per rolling minute across rooms, serialized by a per-user advisory transaction lock.
Host and message writes lock the event before participant rows to serialize pause/close/removal
against sends. Load testing awaits the founder's concurrency N.

### B3 polls (2026-11-01, Workstream B)
Vote-time saved progress is recorded by the database, never accepted from a client. Completed
episodes snapshot as whole-episode boundaries; partial progress retains edition and seconds.
Counts are computed only through poll_results and exclude votes beyond the reader's progress,
hidden options and blocked voters. Votes are immutable and raw records are not API-readable.
Creation and closing serialize with per-user/poll locks; limit is five polls per rolling hour.
Polls use saved progress in rooms, since the room-position exception covers chat only. Initial
poll/option boundaries are whole episodes. As of 2026-12-17, direct RPC calls leave all rows pending.
The server screens each saved row independently and applies option verdicts before the title
so readers cannot see the poll while its options are being screened.

## Open questions (founder / team)

- [ ] Who is assigned to Workstream A and who to B? (Fill in the top of each workstream doc.)
- [ ] Weekly hours each developer can commit, and the hosting budget.
- [ ] Which reality-TV shows and regions first? Is there a confirmed January 2027 schedule?
- [x] Catalog source: hand-entered for the beta (2026-12-18).
- [x] Minimum age for accounts, and safeguards for minors (13; see 2026-12-18).
- [x] Target concurrent users per room for the load test, and the max number of concurrent rooms (50 / 10; 2026-12-18).
- [ ] Who handles moderation shifts, incidents and creator support during the beta?
- [x] Social login provider(s): Google for the beta (2026-12-18; needs OAuth credentials).
- [x] Email provider for reminders (in-app only for the beta; 2026-12-18).
- [ ] Ownership/equity/IP assignment between the founders, documented before outside users join.
- [ ] Trademark/domain check on "SceneTalk".
