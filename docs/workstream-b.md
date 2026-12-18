# Workstream B: Live & Social

**Assigned to:** _(name)_ · **Branch prefix:** `b/` · **Feature folders:** `events`, `rooms`,
`creators`, `polls`, `social`, `notifications` · also owns `src/components/ui/` and the app shell.

**Mission:** fans and creators gather around an episode: schedule a watch party, share the link,
chat live, vote in polls, follow the hosts they like. Everything stays inside SceneLock.

Read first: [AGENTS.md](../AGENTS.md), [architecture.md](architecture.md),
[contracts.md](contracts.md). Every content table you create follows **contract §1** (boundary
columns + SceneLock RLS policy). No exceptions.

Tasks are in dependency order. Items marked **⇠ A** depend on Workstream A; build against seed data
or a stub until then. Each task is done when its acceptance check passes and has a test.

---

## B0. App shell & UI kit (start here; A benefits too)

- [x] Root layout: header with logo, nav (Shows, Events, Profile), auth-aware menu, mobile nav;
      light/dark tokens in `globals.css`
- [x] `src/components/ui`: Button, Input, Textarea, Select, Dialog, Card, Tabs, Avatar, Badge, Toast,
      EmptyState, Skeleton. Accessible (labels, focus rings, keyboard).
- [x] Time-zone helpers: store UTC, render in the viewer's zone, show the zone explicitly
- [x] "Unofficial fan community" footer label (no implied show affiliation)

## B1. Events & RSVP

- [x] `events` table per contract §1, plus host_id, episode_id, title, description, starts_at
      (UTC), host time zone, visibility (`public`/`private`), capacity, spoiler mode
      (`first_watch`/`rewatch`), `invite_token`, status (`scheduled`/`live`/`ended`/`cancelled`)
- [x] Only `creator`/`moderator`/`admin` can create **public** events; anyone can create private ones
      (contract §6)
- [x] Create/edit/cancel/reschedule; cancelled events stay visible as cancelled
- [x] Private events reachable only via the invite link **and** still subject to SceneLock and
      blocking (PRD test 6)
- [x] `rsvps` table; RSVP / un-RSVP; RSVP ≠ attendance
- [x] Events calendar `/events`: upcoming public events filtered by SceneLock, by show, in the
      viewer's time zone
- [x] Event titles/descriptions are host-written content, so they go through A's screening when it
      exists ⇠ A4. Until then events default to the episode's boundary.
- [x] `rewatch` rooms are shown with a clear warning and excluded from protected feeds
- **Accept:** a host schedules, shares a link, and an invitee RSVPs from a phone browser.

B1 validation: `npm run check` covers schemas and pure helpers. The pgTAP suite in
`supabase/tests/events_test.sql` passes (2026-12-02). Phone-browser acceptance remains unverified.

## B2. Rooms & live chat

- [x] Write a short design note in decisions.md first: room position model, Postgres Changes vs
      Broadcast, reconnect behaviour, rate limits
- [x] `room_participants` (event_id, user_id, role `host`/`cohost`/`guest`, joined_at, left_at,
      muted_until, banned)
- [x] `chat_messages` per contract §1. Boundary = the room's current position when sent (first-watch
      rooms) or the event boundary (rewatch rooms).
- [x] Host sets/advances the room position ("we're at 15:00 in E5"); participants opt in to the room
      position while inside the room. Their saved show progress doesn't change (contract §3).
- [x] Join/leave, presence list (Presence carries ids only, never message content)
- [x] Realtime chat via Postgres Changes (RLS-filtered). History/reconnect via RLS-scoped query, so
      no locked replay (PRD test 11).
- [x] Host controls: pause chat, mute, remove, ban (removed/banned can't rejoin, PRD test 8), close
      room; each writes `audit_events`
- [x] Per-user chat rate limit; message length cap; `<ReportButton targetType="chat_message">` ⇠ A5
- [x] Graceful reconnect UI; "room ended" state then `<ProgressPrompt>` ⇠ A2
- [x] Load test: script N simulated clients in one room (N = 50 per room, up to 10 rooms; decisions.md 2026-12-18), measure delivery
      latency and failures; record results in decisions.md
      See [load-test instructions](load-test.md) for scripts/load-test-room.mjs. Founder-sized run pending.
      Result (2026-12-18, local, `scripts/load-test-room.mjs`, N=50, 60 s at 1 msg/s): 3000/3000
      deliveries, 0 lost, p50 293 ms / p95 551 ms / p99 813 ms, no errors. The run found that room
      presence never authorized (Realtime needs broadcast read for private channels); fixed in
      `20261218102000_b_room_presence_join.sql`. Repeat on staging before public launch.
- **Accept:** two+ clients exchange messages reliably; a participant behind the room position never
  receives later messages.

B2 validation: `npm run check` covers server-input validation; SQL leak and control tests in
`supabase/tests/rooms_test.sql` pass (2026-12-02). Private Presence authorization, multi-client delivery/reconnect and browser
acceptance remain unverified. Load testing awaits the founder's N.

## B3. Polls

- [x] `polls`, `poll_options` (each with its own boundary, since options can reveal future
      contestants), `poll_votes` (unique per user per poll)
- [x] Episode-scoped polls on episode pages and inside rooms; creator/host can close a poll
- [x] Results are spoiler-safe: store result snapshots keyed by boundary (or count only votes cast
      by viewers at or before the reader's progress). A viewer must never see results influenced by
      people further ahead (PRD test 5).
- [x] Options/titles are screened like other content ⇠ A4
- [x] Register `poll` / `poll_option` in the moderation registry ⇠ A5
- **Accept:** PRD test 5.

B3 validation: unit/schema checks and SQL regression tests cover polling and PRD test 5.
The updated pending-row pgTAP cases and browser acceptance remain unverified.

## B4. Social: follows, creator pages, Watch With Me

- [x] `follows` (follower_id, followee_id); follow/unfollow; respect `is_private` and blocks
- [x] Following feed: upcoming public events from people you follow (SceneLock-filtered)
- [x] Creator page `/c/[username]`: bio, branding (`creator_pages` table), upcoming events, shareable
      URL
- [x] Watch With Me (basic): "find a room for the episode I'm about to watch": public first-watch
      events for the viewer's next episode, soonest first. No 1:1 matching or stranger contact.

## B5. Notifications

- [x] `notifications` table + `notify()` helper with `canView` check (contract §7)
- [x] In-app notification list; opt-in event reminders (e.g. 15 min before) via a scheduled job
      (Supabase cron or Vercel cron)
- [x] Email reminders only if an email provider is chosen; subjects contain no spoiler text
      (decided 2026-12-18: in-app only for the beta, no provider; nothing to build)
- [x] Leak tests: a notification about locked content is never created or sent

B5 validation: in-app only while the email provider decision is open. The pgTAP suite, cron
scheduling and browser flows await verification.

## B6. Launch readiness (with A)

- [x] Write leak-suite cases for events, chat, polls, feeds, notifications (A owns the suite)
- [ ] Mobile performance pass (Lighthouse on show, event and room pages)
      First local run (2026-12-17, Lighthouse 12 mobile, production build, noisy dev machine): show page
      perf 94 / a11y 96, /events 78–92, /shows 72–75; LCP ~2.2 s and CLS 0 everywhere. Most blocking
      time was unattributable (machine load), not our scripts. Still to do: room page (needs a signed-in
      session) and a rerun on staging.
- [x] Register `chat_message`, `poll`, `poll_option`, `event`, `room` in the moderation registry
      (room reports target events, with a separate room hide policy)
- [x] Instrument `event_created`, `rsvp`, `room_joined`, `chat_sent`, `poll_voted`, `follow`
