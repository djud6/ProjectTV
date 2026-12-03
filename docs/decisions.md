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

2026-11-01 (A2): Catalog administration uses validated JSON records in `/admin/catalog` and the
plain Node ESM importer (see catalog-import.md). Catalog changes and creator approval have atomic
audit events via service-only RPCs. Per-record attribution inherits the show's source for older
writers. Episode titles remain write-only in admin forms; listings never select titles. Edition
switches within an unfinished episode require confirmation because they can unlock different
timestamp discussions. Docker verification remains pending.

Onboarding implementation (2026-11-01): favourites are private catalog preferences in
`favourite_shows`. `/onboarding` saves progress only after explicit confirmation through
`setProgress`, then saves favourites and sets `onboarded_at` last. Saves are retryable rather
than transactional; failures leave onboarding incomplete and disclose possible partial progress
saves. Episode selectors request codes only, never episode titles. Authentication entry and the
post-onboarding show page remain separate A1/A2 tasks; successful setup currently returns home.

## Open questions (founder / team)

- [ ] Who is assigned to Workstream A and who to B? (Fill in the top of each workstream doc.)
- [ ] Weekly hours each developer can commit, and the hosting budget.
- [ ] Which reality-TV shows and regions first? Is there a confirmed January 2027 schedule?
- [ ] Catalog source: hand-entered, or an API (e.g. TMDB/TVmaze)? Check licence/attribution terms.
- [ ] Minimum age for accounts, and safeguards for minors.
- [ ] Target concurrent users per room for the load test, and the max number of concurrent rooms.
- [ ] Who handles moderation shifts, incidents and creator support during the beta?
- [ ] Social login provider(s): Google? Apple? Discord?
- [ ] Email provider for reminders (or in-app only for the beta).
- [ ] Ownership/equity/IP assignment between the founders, documented before outside users join.
- [ ] Trademark/domain check on "SceneTalk".

- 2026-11-01 (A5): 10 reports/hour per reporter, 3 distinct open spoiler reports quarantine published content. Persistent per-reporter hides and restrictive content policies prevent author-policy bypasses. Migration-only target registration installs hide/block and suspended INSERT policies; A3/B integrate when their tables land. Moderator-only RPC previews may bypass SceneLock for review. Warnings are audited; delivery awaits notifications. DB verification pending Docker and shared-contract review pending the other developer.
