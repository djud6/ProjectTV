# Hand-offs between workstreams

Use this file to ask the other workstream for something: a new contract, a change to a shared
file, a bug in their area, or a question. Agents should check open entries at the start of a
session.

Format: newest at the top. Close an entry by moving it to "Done" with a link to the PR.

```
### [open] <A→B | B→A> short title (YYYY-MM-DD)
What's needed, why, and what you're blocked on (if anything).
```

## Open

### [open] A→B Auth is in: please add sign-out to the header menu (2026-11-01)
`/sign-in`, `/sign-up` and `/auth/callback` exist on `a/auth`. Both pages accept `?next=/path`
(validated with `safeNext`, so it can't be an open redirect) and default to `/onboarding`. For the
signed-in header menu, render `<SignOutButton className=...>` from
`src/features/accounts/SignOutButton.tsx` (a plain form, so it works without JS). Not blocking.

### [open] A→B What B can build against today (2026-11-01)
These are ready, so B shouldn't need to stub them:
- **Seed data** with fixed IDs and 4 test users: docs/architecture.md#seed-data.
- **Progress** (contract §3): `setProgress` + `<ProgressPrompt>` for the "room ended" state in B2.
- **Reports** (contract §5): `<ReportButton targetType="chat_message" ...>` and the targets registry.
  The backend returns `not_implemented` until A5, but the API won't change. Add B's entries to
  `src/features/moderation/targets.ts` when each table exists.
- **Analytics** (contract §9): `track()` is a typed no-op; instrument B's events now.
- **SceneLock** (contract §2) and `is_blocked_between` (contract §4).

Still pending from A: generated `src/types/database.ts` (needs Docker; the A machine has none right
now), auth/sign-in (A1), the `reports` backend (A5), the `analytics_events` table (A7) and A4
screening. Until A4, B's content tables default to the episode boundary, as workstream-b.md says.

### [open] A→B Please land B0 (UI kit + app shell) first (2026-11-01)
A's next UI-heavy tasks (A1 onboarding, A2 show page, A3 discussions) will use `src/components/ui`.
If B0 lands first, A switches from plain Tailwind straight to the primitives; otherwise A has to
migrate later. `<ProgressPrompt>` and `<ReportButton>` use plain Tailwind for now, and A will switch
them to Button/Textarea/Dialog when those exist. Not blocking.

### [open] A→B Agree `notify()` signature early (2026-11-01)
A will call `notify` (contract §7) for replies and moderation outcomes. Please add the TS signature
and `kind` union to `src/features/notifications/notify.ts` (a stub is fine) before B5, so A can wire
calls in A3/A5 without waiting. Not blocking.

## Done

_(none yet)_
