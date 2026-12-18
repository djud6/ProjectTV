# Cross-workstream contracts

These are the only places Workstream A (Content & Safety) and Workstream B (Live & Social) depend on
each other. Changing anything here needs the other developer's review. When a contract is
implemented, change its status from **planned** to **ready** and link the code.

---

## 1. Spoiler-boundary columns on every content table (both) — ready

Every table holding user-visible content (comments, chat messages, polls, poll options, events,
rooms, and anything later) includes:

```sql
show_id            uuid not null references public.shows (id),
spoiler_edition_id uuid references public.editions (id),
spoiler_episode    int  not null check (spoiler_episode >= 0),
spoiler_seconds    int  check (spoiler_seconds >= 0),
status             public.content_status not null default 'pending',
author_id          uuid references public.profiles (id) on delete set null,
```

…and this SELECT policy shape (adapt the author/owner column):

```sql
create policy "scenelock read" on public.<table> for select using (
  (status = 'published'
     and public.scenelock_visible(show_id, spoiler_edition_id, spoiler_episode, spoiler_seconds)
     and not public.is_blocked_between(auth.uid(), author_id))
  or author_id = auth.uid()
  or public.is_moderator()
);
```

Founder-approved room exception (2026-11-01): first-watch `chat_messages` SELECT uses explicit
`room_accepted(...)` instead of saved-progress `scenelock_visible(...)`, with active `room_access`,
two-way blocking and published/own-pending/moderator status checks. Rewatch chat still requires
saved-progress SceneLock. This exception is room-only: no chat feeds, search or notifications.
Events start at the previous whole episode boundary (show-level for episode 1). Host writes
enter as pending, then the server screens the saved title and description against the event's
boundary before publishing or quarantining them. Moderators can reclassify event text independently
of chat, and only moderators can restore quarantined or removed events. Joining never accepts,
and accepting never writes saved progress. Consent must match the displayed episode, seconds, and
edition. A position mismatch requires fresh consent. The first chat message pins the spoiler mode. See `20261101185000_b_room_progress.sql`.

Content that needs no review may be inserted as `published` by server code. Content that fails
screening stays `pending` or `quarantined`.

## 2. SceneLock functions (A owns) — ready

- SQL: `public.scenelock_visible(show, edition, episode, seconds)` and
  `public.scenelock_can_view(viewer, …)`.
- TS: `canView(progress, boundary)` in `src/lib/scenelock/visibility.ts`.
- **For B:** to check a list of users server-side (e.g. notification fan-out), load their
  `viewer_progress` rows with the service client and call `canView` for each.
- `scenelock_can_view(viewer, …)` is executable only by the service role and SECURITY DEFINER
  functions (2026-12-17). In RLS and client RPCs use `scenelock_visible(…)`, which checks the caller.

## 2a. Spoiler screening (A owns) — implemented

- `screenComment(text, boundaryEpisode, episodes, contextSeasonId?)` in
  `src/features/discussions/screen.ts` is the one screener. Load `episodes` with
  `loadScreenEpisodes(showId?)` (`screen-context.ts`, service role): it pages the whole catalog and
  attaches the moderator-only `spoiler_terms`. It returns null on any load error; treat that as
  "leave pending / quarantine", never publish.
- `spoiler_terms` is readable and writable only by moderators/admins; never send a term to a client.

## 3. Progress (A owns) — ready (not yet run against a live DB)

- A provides `setProgress({ showId, editionId, episode, positionSeconds, episodeCompleted })`
  as a Server Action in `src/features/progress/actions.ts`, plus a `<ProgressPrompt showId>` client
  component asking the user to confirm a progress update.
- Code: [actions.ts](../src/features/progress/actions.ts),
  [ProgressPrompt.tsx](../src/features/progress/ProgressPrompt.tsx). Usage:
  `<ProgressPrompt showId={id} suggestion={{ editionId, episode: 5, episodeCompleted: true, label: "S1E5" }} />`.
  `label` must be spoiler-free (the `display_code`, never the title).
- **B never writes `viewer_progress`.** When a watch party ends, B shows `<ProgressPrompt>` so the
  user can confirm "I've finished E5".
- B's room position (where the room currently is during a live party) is B's own data and lives in
  B's tables.

## 4. Blocking (A owns) — ready (SQL + UI; DB verification pending)

- `public.is_blocked_between(a, b)` is available now. B must use it for room joins, chat visibility,
  follows, RSVPs on someone's event and poll comments.
- A provides `blockUser(userId)` / `unblockUser(userId)` and `<BlockButton userId />` in `src/features/moderation` (Server Component with client controls).

## 5. Reports & moderation (A owns; B registers targets) — ready (DB verification pending)

- A creates `reports` and the RPC/Server Action
  `reportContent({ targetType, targetId, kind: 'spoiler' | 'abuse' | 'spam' | 'other', note })`, plus
  a reusable `<ReportButton targetType targetId />`.
- Code: [actions.ts](../src/features/moderation/actions.ts) (`reportContent`, returns
  structured success/failure results; A5 backend implemented), [report.ts](../src/features/moderation/report.ts)
  (zod schema + types), [ReportButton.tsx](../src/features/moderation/ReportButton.tsx) (takes an
  optional `onReported(kind)` so the caller can hide a reported spoiler at once),
  [targets.ts](../src/features/moderation/targets.ts). B can render `<ReportButton>` and add registry
  entries now; nothing changes on B's side when the backend arrives.
- Target types: `comment`, `profile` (A) and `chat_message`, `poll`, `poll_option`, `event`, `room`
  (B).
- A maintains a registry in `src/features/moderation/targets.ts` mapping each target type to its
  table and preview fields. **B adds entries for B's tables via PR.** Since every content table
  follows contract §1, the moderation console can hide/remove/restore/reclassify generically by
  updating `status` and the boundary columns, then writing `audit_events`.
- "Report spoiler" immediately hides the item from the reporter. A threshold, or a moderator, hides
  it for everyone (`quarantined`).
- Room-level host actions (mute, remove, ban) are B's and must write `audit_events` with
  `action = 'room.*'`.

### A5 policy integration (2026-11-01)

`20261101170000_a_reports.sql` implements the backend. B's targets are registered in `20261202120000_b_moderation_targets.sql`.
Content owners must register after creating their table and its base SceneLock/author policies:

```sql
select public.register_moderation_target('comment', 'comments', 'author_id');
```

This adds **restrictive** SELECT policies for `hidden_for_viewer(type,id)` and bidirectional blocking,
plus restrictive INSERT/UPDATE policies using `not public.is_suspended(auth.uid())`. The existing base
SceneLock policy is still required. Only migration/admin roles can register tables. Register B's
corresponding type/table pairs and keep `targets.ts` in sync; never accept SQL identifiers from clients.
Profile reports support warn/suspend; profiles have no content lifecycle/boundary to quarantine.
Three distinct open spoiler reports quarantine published content; resolved reports do not count.
Reporter hides persist after resolution/restoration. Report insertion is limited to 10/hour/user,
serialized in the DB; only RLS-visible targets can be reported. Warnings and suspensions are recorded
with their reason in `audit_events`; delivery notifications await B's `notify()` implementation.
`/mod` is moderator/admin-only, including its preview RPC; moderation review intentionally bypasses
SceneLock for reviewers. No service-role content is sent through public surfaces.
`<AppealForm targetType targetId />` is ready for removed-content author views; the RPC checks
ownership and removal, allows one lifetime appeal per target, and the console includes appeals.

Moderators and admins triage all quarantined content in **Screened out** on /mod.
`screened_queue(p_after, p_type, p_id)` returns total, has_more and up to 50 items with
moderation previews and the latest available content.screen_hold reason. Pass the last
queued_at, target_type and target_id unchanged for the next page. Age uses creation time
(parent poll for options, last edit for creator pages). Room and event share one event entry.
Creator pages register as creator_page using user_id as id and allow whole-episode boundaries.
Reclassify raises the boundary while keeping the item held. Publish (restore) releases it
through SceneLock and triggers eligible comment reply and mention notifications.

## 6. Profiles, roles and creator approval (A owns) — ready

- B reads `profiles.role`. Only `creator`/`moderator`/`admin` can host public events.
- Creators are approved manually during the beta. A's admin page sets `role = 'creator'`.
- B owns the public creator page (`/c/[username]`) and its branding fields. B adds those columns to
  a separate `creator_pages` table rather than to `profiles`.
- Profile page `/u/[username]` and `/settings` (A). `display_name`, `bio` and `avatar_url` are no
  longer directly updatable by users: the settings action screens text for spoilers and writes via
  the service client. `avatar_url` is a storage path in the public `avatars` bucket
  (`<user id>/<file>.png|jpg|webp`); render it with `avatarUrl()` from
  `src/features/accounts/avatar.ts`, and `<Avatar name src>` accepts the result.
- `public.profile_activity_visible(user)` says whether the viewer may see a profile's activity
  (owner, moderator, or not blocked and either public or an accepted follower via B's
  `public.is_following`). Use it before listing a user's activity anywhere.
- **Account deletion:** `deleteAccount` removes the user's avatar files, then deletes the auth user,
  which cascades to `profiles`. A's `before delete on public.profiles` trigger blanks their comments
  and writes an audit row inside the same transaction. Every FK to `profiles` must therefore be `on delete cascade` or
  `set null`; B's tables needing extra cleanup (hosted events, chat text) handle it in their own
  `before delete on public.profiles` trigger. `/api/account/export` returns the user's own rows
  through the RLS client; add new user-owned tables to its list in
  `src/app/api/account/export/route.ts`.

### Follows (B owns) - implemented, database verification pending

[public.is_following(viewer uuid, target uuid)](../supabase/migrations/20261217100000_b_follows.sql)
returns true only for an accepted, unblocked follow visible to the signed-in participant.
For private activity use `public.is_following(auth.uid(), profile_id)` alongside SceneLock.
Import [FollowButton](../src/features/social/index.ts) from `@/features/social` and render
`<FollowButton userId={profile.id} />`. Followees review requests at `/events/following`.
Creator branding uses episode zero and a catalog show for the required SceneLock foreign key.

## 7. Notifications (B owns) — implemented (database verification pending)

- B creates `notifications` and the server-only helper
  `notify({ userId, kind, payload, boundary })` in `src/features/notifications/notify.ts`.
- `notify` runs `canView` against the recipient's progress before inserting or sending, and never
  includes spoiler text in email/push subjects.
- [notify.ts](../src/features/notifications/notify.ts), `NotifyInput` returns `Promise<void>`.
  `NotificationKind` = `reply | mention | moderation_outcome | event_reminder`;
  payload = `{ targetId: string; actorId?: string }` (IDs only); boundary = `SpoilerBoundary`.
  [In-app delivery](../supabase/migrations/20261217130000_b_notifications.sql) checks both the
  stored boundary and current published target. Event reminders target RSVP'd events. Other kinds
  currently require a visible comment ID. The helper silently skips inaccessible targets and errors.
  The minute job calls `public.enqueue_event_reminders()` where pg_cron is available.
- A calls `notify` for reply/mention/moderation-outcome notifications. Those are optional for the
  beta.

## 8. Shared UI (B owns) — ready

- B sets up the app shell (header/nav, auth-aware menu) and primitives in `src/components/ui`
  (Button, Input, Textarea, Dialog, Card, Tabs, Avatar, Badge, Toast, EmptyState) early, so A doesn't
  invent parallel ones.
- Ready: [UI exports](../src/components/ui/index.ts), including Select and Skeleton;
  [Header](../src/components/shell/Header.tsx) uses the server client's `auth.getUser()`.
  See docs/handoffs.md for props. A may migrate its plain Tailwind as convenient.

## 9. Analytics (A owns helper; each instruments own features) — implemented

- A creates `analytics_events` (no PII beyond user id) and `track(name, props)`.
- Code: [src/lib/analytics/track.ts](../src/lib/analytics/track.ts) (server-only, typed event names).
  It writes to `analytics_events` with the service client (user id from the session; no API
  reads or writes). Props are for ids/enums: strings over 64 chars and odd keys are dropped.
- Event names: `signup`, `progress_set`, `comment_created`, `report_created` (A) and
  `event_created`, `rsvp`, `room_joined`, `chat_sent`, `poll_voted`, `follow` (B).

## 10. Polls (B owns) - implemented; database validation pending

`polls` are scoped to exactly one episode or event; options each carry contract 1 columns.
B3 uses whole-episode boundaries, including in rooms, and never writes viewer_progress.
`create_poll` is authenticated (episode: any viewer with sufficient progress; room: event host),
limited to five creations per rolling hour, and inserts only pending rows. The server screens
each saved title and label with `screenComment` at its own episode boundary. Only the service
client applies screening verdicts, conditional on unchanged pending text and boundary.
`vote_poll(p_poll, p_option)` snapshots saved progress in the database, with null seconds for a
completed episode. Unique (poll_id,user_id) prevents repeat votes. Raw poll_votes have no API grants.
`poll_results(poll_id)` is the only result surface: published, SceneLock-safe options only, counting
only recorded voter boundaries the reader can view via scenelock_can_view, with two-way blocking.
`close_poll(p_poll)` permits the author, event host or moderator and serializes against voting.
A can render `EpisodePolls` as documented in handoffs. This addition needs A's shared-contract review.
