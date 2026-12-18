# First-watch room load test

Use a disposable local or isolated staging project with synthetic data only. Never run against
production. The script creates confirmed Auth accounts and writes real RSVPs, attendance and chat.
It rejects every remote origin unless you explicitly confirm staging. Never point a local proxy
at production. Check the effective shell environment too, since it overrides Node's env file.

1. Use Node 24 and install the repo dependencies. For local testing run `npm run db:start` with
   Docker and apply the current migrations. Copy the local API URL, anon key and service-role key
   into `.env.local` using the names in `.env.example`. Keep secrets out of git and logs.
2. In the app, schedule a dedicated first-watch event for **episode 1** with a show-level
   boundary (fresh users have no progress). Allow N free RSVP and participant slots beyond the
   host. Wait for publication, then join as host to start the room. Leave chat unpaused and the
   position fixed throughout setup and measurement. For private events also set
   `ROOM_INVITE_TOKEN` to the invite UUID in the env file.
3. Replace EVENT_UUID with the event ID. Smoke test first, then use the agreed size.

```sh
node --env-file=.env.local scripts/load-test-room.mjs --event EVENT_UUID --users 2 --duration 12 --rate 0.5
node --env-file=.env.local scripts/load-test-room.mjs --event EVENT_UUID --users 50 --duration 60 --rate 1
```

For staging, use a separate protected env file with the matching HTTPS origin and keys.
Compare the project reference with the staging dashboard before appending
`--i-know-this-is-not-prod`. The override cannot verify the project's identity.

Defaults are 50 clients (`-n` or `--users`), 60 seconds and 1 message/second **across the room**,
round-robin. Choose duration × rate ≥ N for every client to send. Allow headroom below 20 messages
per minute per user and at least one second between that user's sends. Setup pauses 305 seconds
after each group of 25 before the next group to accommodate local Auth limits. Other sign-ins
from the same IP can still cause throttling. Check staging Auth and Realtime quotas before running.

Each signed-in client RSVPs, joins, accepts the displayed position and subscribes to filtered
Postgres Changes and private ID-only Presence. No saved progress changes. Timing starts after
subscriptions are ready. Latency runs from insert dispatch to the first matching INSERT callback
per client, including the sender. This measures Realtime delivery, excluding browser rendering,
history refresh requests and reconnect backfill. The generator retains receipts in memory.

After a ten-second drain, expected deliveries = successful inserts × N. Lost counts missing
deliveries. messagesMissingForAnyone counts distinct affected messages. Percentiles use received
deliveries only (null if none). Failed requests are errors, excluded from expected deliveries.
A timeout may leave an unconfirmed write. Errors, loss, no successful sends or missed schedule
set a nonzero exit code. Discard runs with setup or connection errors and investigate before retrying.

Normal exit attempts to leave and delete only accounts created by this run. Chat rows can remain.
After interruption or cleanup errors, match Auth emails to the printed run ID
(`room-RUN_ID-INDEX@example.com`) before removing leftover test users. Retire the test event.
Record the founder-approved N, commit, environment, rate, duration, percentiles, loss and errors
in [decisions.md](decisions.md) after a real run. The default is not a launch target.
