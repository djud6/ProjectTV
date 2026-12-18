# Workstream A: Content & Safety

**Assigned to:** _(name)_ · **Branch prefix:** `a/` · **Feature folders:** `accounts`, `catalog`,
`progress`, `discussions`, `moderation`, `search` · also owns `src/lib/scenelock/` and the
foundation migration.

**Mission:** a viewer can sign up, say where they are in a show, and talk about it without ever being
spoiled, and the team can act quickly when something goes wrong. You own the product's core promise.

Read first: [AGENTS.md](../AGENTS.md), [architecture.md](architecture.md),
[contracts.md](contracts.md).

Tasks are in dependency order. Items marked **⇢ B** unblock Workstream B, so do them early. Each task
is done when its acceptance check passes and has a test (pgTAP for RLS/SQL, vitest for logic).

---

## A0. Foundation hand-off ⇢ B

- [x] Foundation migration: profiles, catalog, progress, SceneLock functions, blocks, audit log
- [x] SceneLock pgTAP + vitest suites (18 + 17 cases)
- [x] Run `npm run db:start && npm run test:db` on a machine with Docker and confirm the pgTAP suite
      passes against real Supabase (2026-12-17: 24 files, 588 assertions, all passing).
- [x] `supabase/seed.sql`: one reality show with 2 editions, 2 seasons, ~10 episodes (incl. a
      special), plus 4 test users (mid-season, not started, finished, moderator) ⇢ B
- [x] Generate `src/types/database.ts` and commit ⇢ B

## A1. Accounts & onboarding ⇢ B

- [x] Sign up / sign in / sign out (email + one social provider), auth callback route ⇢ B. Social
      buttons appear once a provider is chosen (decisions.md) and set in `NEXT_PUBLIC_AUTH_PROVIDERS`.
- [x] Onboarding: pick username (replace placeholder), choose favourite shows, set progress per show
      (default "not started"); set `onboarded_at`
- [x] Profile page `/u/[username]` and edit settings (display name, avatar upload to Storage, bio,
      private toggle). Private profiles hide activity from non-followers.
- [x] Minimum age gate at signup (13; under-16 private by default, minors can't be creators) (age decided by founder; see decisions.md)
- [x] Account deletion: delete auth user → cascade/anonymize per the privacy policy; export own data
      as JSON
- **Accept:** a new user can go from signup to a show page with progress set, on a phone-width
  screen.

## A2. Catalog & progress ⇢ B

- [x] Show page `/shows/[slug]`: seasons and episodes in `episode_order`. **Episode titles past the
      viewer's progress are hidden** (show the `display_code` only). Enforced in the DB: `episodes.title`
      is not granted to API roles; titles come from `visible_episode_titles(show)`.
- [x] Admin catalog tooling (moderator/admin only): create/edit shows, editions, seasons, episodes,
      with a source/attribution field. A CSV/JSON import script is fine for the beta.
- [x] `setProgress` Server Action + `<ProgressPrompt>` component (contract §3) ⇢ B
- [x] Progress UI: "I'm on E5 at 23:10" or "I finished E5", with a choice of edition. Moving forward
      asks for confirmation; moving back is allowed.
- [x] Progress change revalidates the viewer's cached pages
- **Accept:** PRD test 9: change progress, and no stale page or feed shows newly locked content.

## A3. Discussions

- [x] Send reply and mention notifications for published comments through `notify()`.
- [x] `comments` table per contract §1, plus `episode_id`, optional `scene_seconds`, `parent_id`,
      `body`, `edited_at`; RLS policies; rate limit on insert
- [x] Episode discussion page: thread list for the episode, optional timestamp anchor ("at 23:10"),
      replies (inherit boundary), sort by time-in-episode / newest. `/shows/[slug]/e/[order]`
- [x] Author can raise the boundary ("contains spoilers up to E7"). At post time in the UI;
      `raiseCommentBoundary` action exists but has no UI after posting yet.
- [x] Edit sends the comment back to `pending` until re-screened; delete is a soft delete (enforced
      in the trigger; `editComment`/`deleteComment` actions exist, edit/delete UI still to do)
- [x] Sanitize/escape all user text; no raw HTML
- **Accept:** PRD tests 1, 2 and 4 through the comments API, direct link and SSR page.

## A4. Spoiler screening

- [x] Server-side screener runs on create/edit: detects references to later episodes (codes like
      "E10"/"episode 10", endgame and outcome wording) plus an admin-managed per-episode **spoiler term
      list** (`/admin/spoiler-terms`, moderators only). Hits are `quarantined` for moderators, who can
      reclassify. Every screener caller loads episodes and terms through `loadScreenEpisodes()`.
- [x] Unscreened or uncertain content is never `published`
- [x] Keep it rule-based for the beta; an LLM classifier is a later, optional add-on
- **Accept:** PRD test 3: a comment tagged E2 that mentions E10 is held, and a moderator can
  reclassify it.

## A5. Reports, moderation, blocking

- [x] Screened out queue for moderators across registered content targets (DB verification pending).

- [x] `reports` table, `reportContent` action, `<ReportButton>` (contract §5) ⇢ B. Interface and
      component and backend implemented; SQL verification pending Docker.
- [x] `src/features/moderation/targets.ts` registry with `comment` and `profile` ⇢ B
- [x] Moderation console `/mod`: queue by age/severity, preview with boundary, actions (hide,
      remove, restore, reclassify boundary, warn/suspend user), resolution notes; every action writes
      `audit_events`
- [x] Appeals: the author of removed content can request review once (simple form → queue)
- [x] Block/unblock UI and action; blocked users' content is hidden both ways in A's surfaces
- [x] Suspended users can't post (RLS or insert check)
- **Accept:** PRD tests 7 and 10; a "report spoiler" hides the item for the reporter immediately.

A5 integration: content tables are registered with `public.register_moderation_target` (comments in A5, B's tables in `20261202120000_b_moderation_targets.sql`); see contract 5. Removed-content pages can mount `AppealForm`. Cross-workstream contract changes require the other developer's review.

## A6. Search & previews

- [x] Search shows/episodes/comments via the RLS-scoped client only. Autocomplete must not suggest
      locked episode titles or comment text.
- [x] Share links and OG metadata for shows/comments contain no spoilers (episode code only;
      comment text only if boundary = 0)
- [x] Signed-out visitors see show-level content only

## A7. Safety & launch readiness (A leads, B contributes)

- [x] **Cross-surface leak suite:** for each surface in architecture.md's enforcement table, a test
      where a viewer behind the boundary tries API, direct link, search, notification and realtime.
      B writes the cases for B's surfaces; A owns the suite and the CI job.
- [x] Rate limits and basic anti-spam on signup/post/report (comments 10/min + 60/hour, reports ~10/hour,
      sign-up honeypot; sign-up/sign-in request limits are Supabase Auth settings: set them in the dashboard)
- [ ] Legal/policy pages: Terms, Privacy, Community Guidelines, report contact (text from the
      founder; you build the pages)
      Draft pages and footer links are ready. Founder copy and contact details pending.
- [x] `analytics_events` + `track()` (contract §9)
- [ ] Backup/restore drill on the staging project; written incident checklist
      (checklist written in docs/runbook.md; local drill passed 2026-12-18 with two procedure fixes recorded there; staging run pending)
      [Runbook and incident checklist](runbook.md) written. Staging drill pending.
- [x] Security pass: authz on every Server Action, no service-role key in client bundles, input
      validation, CSP basics
