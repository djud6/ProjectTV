# Events (Workstream B)

B1 owns event scheduling, private invitations and RSVP. All application reads/writes use the
signed-in RLS client. Moderation status is separate from event lifecycle (`event_status`).
The database pins new content to the whole episode until A4 screening is integrated.

Invite tokens are not selectable from ordinary event queries. Hosts retrieve their own token
through `host_event_token`; authenticated invite holders use `event_by_invite`, which enforces
publication, SceneLock and blocking. `rsvp_event` serializes capacity checks and verifies access
again. RSVP grants future private-detail access while progress and blocking still permit it.

Generated database types and pgTAP validation await a Docker-capable environment.
