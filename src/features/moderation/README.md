# Moderation (Workstream A)

Stable report/block APIs, moderation console and appeals. Backend: migration
`20261101170000_a_reports.sql`; contracts 4/5 describe registration and policy integration.
Content owners register their table in SQL and add the corresponding TS target entry.
No content tables from A3 or Workstream B are created here. SQL tests use a rollback-only fixture.
