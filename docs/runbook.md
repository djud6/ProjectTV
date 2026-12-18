# SceneTalk recovery and incident runbook

Use UTC. The responding developer coordinates until relieved. Assign a scribe and a technical
owner. A covers SceneLock, accounts and moderation. B covers rooms, events and notifications.
The founder owns external updates and assigns a moderator and creator contact before launch.
Keep the current call list and project references in the team's private operations records.

## Backup and recovery choices

Confirm source and target project references with a second operator. Use separate credentials,
TLS for hosted connections and a protected password file. Run commands in a private shell.
Store dumps outside the checkout on encrypted storage with restricted access. Record the Git
revision, migration versions, Postgres version, UTC snapshot time and SHA-256 checksums.
Keep an independent copy. Treat dumps and logs as sensitive. Never attach them to tickets.

### Hosted recovery

For a project with point-in-time recovery (PITR), confirm it is enabled under Database →
Backups and check the available recovery window. Record the latest restorable time. For a
scheduled backup, verify a completed snapshot and its timestamp. Before recovery, stop writes
and jobs, preserve the current state and identify the last good UTC instant before damage.
Prefer a separate recovery project when available. An in-place restore replaces later changes
and takes the project offline. Obtain founder approval for the target, downtime and potential
loss first. Select the snapshot or PITR timestamp in Backups, verify the project again,
confirm restore and monitor until healthy. Reconcile later writes before reopening.

For a portable **public schema** snapshot, use a matching PostgreSQL client and direct or
session-pooler connection. These shell examples use connection URIs supplied privately.
Restore only into a fresh disposable Supabase target with matching extensions, roles and
referenced Auth users and no existing SceneTalk tables. Inspect the archive list before use.

```sh
pg_dump --dbname="$SOURCE_DB" --format=custom --schema=public --no-owner --file="$SAFE/app.dump"
pg_restore --list "$SAFE/app.dump"
pg_restore --dbname="$TARGET_DB" --no-owner --single-transaction --exit-on-error "$SAFE/app.dump"
```

This partial export excludes Auth, other schemas and publication configuration. Check object
ownership, security-definer permissions, grants, RLS and Realtime membership against migrations.
Use managed recovery or the full CLI workflow below for an identity-dependent drill. Database
backups do not restore Storage object bytes. Inventory objects, secrets, Auth configuration,
webhooks and scheduled jobs separately. Keep outbound integrations disabled during tests.
See [Supabase backups](https://supabase.com/docs/guides/platform/backups).

### Local snapshot or migration to a fresh project

Start Docker and run `npm run db:start`. Quiesce writes across all three dumps. Set SAFE to an
empty encrypted directory and TARGET_DB to a separate fresh Supabase database. For a staging
source substitute `--db-url "$SOURCE_DB"` for each `--local`. Review custom roles, required
extensions and managed schema compatibility before importing. Never reset the source.

```sh
npx supabase db dump --local --role-only -f "$SAFE/roles.sql"
npx supabase db dump --local -f "$SAFE/schema.sql"
npx supabase db dump --local --data-only --use-copy -f "$SAFE/data.sql"
psql -X --dbname="$TARGET_DB" --single-transaction --set ON_ERROR_STOP=on \
  --file="$SAFE/roles.sql" --file="$SAFE/schema.sql" \
  --command="SET session_replication_role = replica" --file="$SAFE/data.sql"
```

The restore session suppresses triggers during data loading to avoid duplicate profile creation.

**Lessons from the first drill (2026-12-18, local):**
- Restoring `data.sql` onto a database built from migrations fails on duplicate keys, because
  migrations seed `public.moderation_targets` and `storage.buckets`. In the same transaction, before
  loading data, run `truncate public.moderation_targets, storage.buckets cascade;`.
- Restore a data dump onto the **same migration version** it was taken from, then apply newer
  migrations. Restoring an older dump onto a newer schema silently drops rows that newer migrations
  seeded (the drill lost the `creator_page` registry row this way).
- On Windows Git Bash, set `MSYS_NO_PATHCONV=1` before `docker exec ... psql -f /tmp/...`, or the
  path is rewritten and psql loads nothing without failing loudly. Always compare row counts.
- Result: row counts for profiles, auth users, events, episodes and progress matched; no orphaned
  profiles; RLS policies intact. A staging run is still required.
Use a privileged restore account on the isolated target. Verify foreign keys and profile links
afterward. Stop on errors and retry on a fresh target after resolving the cause. Check migration
history separately before applying future migrations. Re-enable required Realtime publications
on the target. See the [Supabase migration guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

## Staging restore drill

1. Schedule a window with A, B and the founder. Agree recovery time and allowable data loss.
   Use synthetic staging data and an isolated destination. Verify no clients, email or reminder
   jobs can reach real users. Record start time.
2. Create two ordinary viewers with different confirmed progress, a blocked pair, a published
   comment beyond one viewer, a quarantined item and a first-watch room. Record IDs, expected
   access and counts for profiles, progress, comments, events, messages and audit events.
3. Take and checksum a backup as above or mark a recoverable PITR instant. Add a distinct
   post-snapshot marker after the capture. Keep staging intact for comparison.
4. Restore the selected snapshot to the isolated target. If PITR only supports in-place recovery,
   rehearse on a disposable staging clone prepared before step 2. Never use production.
5. Compare counts and IDs, confirm the later marker is absent, sign in as both viewers and run
   the verification below. Test a new write, report, hide and room join. Verify audit records.
6. Record elapsed time to verified service and the gap between the simulated failure and latest
   recovered write. Fail on any leak, unexplained mismatch or missed target. Assign remediation
   and repeat. Disconnect the test app, retire the clone and remove temporary credentials and
   exports according to the agreed retention plan.

Copy this record into the private drill log for each attempt.

- [ ] Date, operator, reviewer, source/target references and revision ______
- [ ] Method, backup ID/checksum, recovery point and marker result ______
- [ ] Start, verified finish, elapsed vs target, lost interval vs target ______
- [ ] Counts, Auth, grants/RLS, Realtime, audit and SceneLock evidence ______
- [ ] Pass/fail, issues, owners, repeat date and founder notified ______
- [ ] Cleanup completed by ______

## Incident response in the first hour

**0–10 minutes.** Open a restricted incident log. Record discovery time, affected surfaces,
opaque IDs, scope, last deploy and actions. Preserve access logs and audit evidence without
copying message bodies, secrets or spoilers into general channels. Notify the founder and both
developers. Assign the relevant responders below. Freeze deployments and set the next update time.

**10–30 minutes.** Contain the incident. If scope is unclear, disable the affected path at its
source, including direct API and background delivery. A UI change alone cannot contain a leak.

| Incident | Immediate action and escalation |
| --- | --- |
| Spoiler leak | Alert moderators and B. Hide the item, pause affected rooms and stop related reminders. Capture viewer boundary and edition. Check direct reads, search, previews, caches and existing notifications. |
| Abuse or harassment wave | Alert moderators, hosts and creator support. Pause chat, mute or ban abusive participants, quarantine posts and prioritize threats. Escalate credible immediate danger to the safety lead or founder for emergency response. |
| Data exposure | Page A and the founder immediately. Restrict affected access, preserve logs, revoke exposed credentials and sessions, rotate affected secrets and redeploy dependents. Involve provider security and privacy counsel to assess scope and required notices. |
| Outage | Alert the deployment owner and hosting or Supabase support. Check provider status, deploys, database connections, Auth and Realtime. Shed load, stop retries and roll back a faulty compatible app release. Restore data only for confirmed loss or corruption. |

### Hide content quickly

1. A moderator opens `/mod`, checks the target and boundary, chooses Hide and records a short
   incident reference as the resolution note. Hide quarantines the item. A reporter's personal
   hide does not verify global removal.
2. For a known ID without a queue entry, use an authenticated moderator client in a trusted
   operator session. Check the error and corresponding `content.hide` audit entry.

```ts
const { error } = await db.rpc("moderate_content", {
  p_type: "chat_message", p_id: messageId, p_action: "hide", p_note: incidentId,
});
if (error) throw error;
```

3. Ask the host to select **Pause chat** (the `room_host_action` RPC with `p_event` and
   `p_action: "pause"`). Pausing stops new messages. Hide existing messages separately.
   To withdraw the whole event, hide target type `event` with the event UUID. Verify from a
   separate ordinary account. Already delivered copies may remain on devices.

**30–60 minutes.** Confirm containment with an independent viewer. Estimate affected users and
time range, document what remains unknown and give the founder a spoiler-free update for affected
users and hosts. Assign the fix and next check-in. Keep affected paths closed until verified.

### Verify SceneLock before reopening

- Add a regression case for the failure. On a clean local stack at the candidate revision run
  `npm run check` and `npm run test:db`. Confirm `supabase/tests/scenelock_test.sql` and
  `supabase/tests/leak_suite_test.sql` both ran and passed. Do not run fixture suites on production.
- On staging or the restored clone, use separate ordinary sessions, never service-role reads.
  Confirm a behind viewer gets no locked payload via direct URL/API, search, feeds, previews,
  polls, notifications or Realtime. Verify an eligible viewer sees the published control.
  Check both block directions and that quarantined content remains hidden.
- Advance a first-watch room with one viewer still at the old position. Confirm no later chat
  arrives live or via history on reconnect until explicit acceptance. Verify saved progress
  stays unchanged. Check logs for renewed errors.
- Have A and B review evidence. Restore only reviewed content, resume chat and jobs gradually,
  monitor and record the all-clear, follow-up owners and next review date.
