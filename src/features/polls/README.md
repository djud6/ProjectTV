# Polls — Workstream B

Episode and event polls with individually gated options. `EpisodePolls` is the server integration
component for A's episode route. `Polls` renders room polls. All data uses authenticated RLS;
results come exclusively from `poll_results`. See contracts 1/10 and the B3 handoff.

The server screens pending titles and labels with A's comment screener. Run `npm run check` for
unit/schema validation and `npm run test:db` for SQL regressions (requires Docker).
