# Catalog administration

`/admin/catalog` permits moderators and admins to create or edit one JSON record at a time.
The page lists IDs and existing metadata. Add `"type"` to a listed record to edit it.
Only admins can approve ordinary users as creators, by profile UUID. Each write is audited
atomically. Episode titles are write-only here; omit `title` on an episode edit to preserve it.
All catalog text other than episode titles must be spoiler-free. Episode codes must be `S1E5`
or `E5`; use these codes for specials too.

The importer accepts an array with the following record shapes (replace example IDs with UUIDs):

```json
[
  {"type":"shows","id":"10000000-0000-0000-0000-000000000001","slug":"example","title":"Example","kind":"series","description":null,"source":"Hand-entered; attribution URL"},
  {"type":"editions","id":"20000000-0000-0000-0000-000000000001","show_id":"10000000-0000-0000-0000-000000000001","name":"Broadcast","is_default":true,"source":"Hand-entered"},
  {"type":"seasons","id":"30000000-0000-0000-0000-000000000001","show_id":"10000000-0000-0000-0000-000000000001","season_number":1,"title":null,"source":"Hand-entered"},
  {"type":"episodes","show_id":"10000000-0000-0000-0000-000000000001","season_id":"30000000-0000-0000-0000-000000000001","episode_order":1,"display_code":"S1E1","title":"Arrivals","runtime_seconds":2700,"air_date":"2026-10-01","source":"Hand-entered"}
]
```

`id` is optional: omit to create with a generated UUID, supply an existing ID to edit. All
other fields are required except episode `title`. Nullable fields accept JSON null.
Orders start at 1 and are unique across the show. Season numbers start at 0. Attribution
must be nonempty. Unknown fields, invalid UUIDs/dates and negative runtimes are rejected.
Changing the default edition requires saving the old default with `is_default:false` first.

Run with installed dependencies and Node supporting `--env-file`:

```sh
node scripts/import-catalog.mjs catalog.json --validate-only
node --env-file=.env.local scripts/import-catalog.mjs catalog.json
```

The environment needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and
`CATALOG_ACTOR_ID` (the moderator/admin profile UUID responsible for this import).
Apply the catalog-admin migration first. Validation runs before any writes. Put parents
before children. Each record commits separately with its audit event; a failure stops the
import and earlier records remain committed. Supply stable IDs to retry safely. Keep the
service key and any input files containing unreleased titles out of version control.
