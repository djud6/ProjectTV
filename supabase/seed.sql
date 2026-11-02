-- Local development seed. Loaded by `npm run db:reset` after migrations (see config.toml).
-- Fictional data only. IDs are fixed so tests, fixtures and both workstreams can reference them;
-- the full list is in the "Seed data" section of docs/architecture.md.
--
-- Test logins (password for all: password123):
--   mid@scenetalk.test       in S1E3 at 23:10 on Broadcast
--   fresh@scenetalk.test     not started (no progress row)
--   finished@scenetalk.test  finished every episode
--   mod@scenetalk.test       moderator, not started

-- ---------------------------------------------------------------------------
-- Catalog: one series, 2 editions, 2 seasons, 10 episodes (incl. a special)
-- ---------------------------------------------------------------------------

insert into public.shows (id, slug, title, kind, description, source) values
  ('5e000000-0000-0000-0000-000000000001', 'villa-confidential', 'Villa Confidential', 'series',
   'Twelve singles, one villa, and a vote at the end of every week.',
   'Fictional seed data for local development');

insert into public.editions (id, show_id, name, is_default) values
  ('ed000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', 'Broadcast', true),
  ('ed000000-0000-0000-0000-000000000002', '5e000000-0000-0000-0000-000000000001', 'Streamer cut', false);

insert into public.seasons (id, show_id, season_number, title) values
  ('5ea00000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', 1, 'Season 1'),
  ('5ea00000-0000-0000-0000-000000000002', '5e000000-0000-0000-0000-000000000001', 2, 'Season 2');

-- Several titles are spoilers on purpose ("Ruby Walks Out", "The Winners"), so title gating on
-- the show page can be checked against the seed users.
insert into public.episodes
  (id, show_id, season_id, episode_order, display_code, title, runtime_seconds, air_date) values
  ('e9000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000001',  1, 'S1E1',       'Arrivals',             2700, '2026-09-07'),
  ('e9000000-0000-0000-0000-000000000002', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000001',  2, 'S1E2',       'First Impressions',    2640, '2026-09-08'),
  ('e9000000-0000-0000-0000-000000000003', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000001',  3, 'S1E3',       'The Bombshell',        2760, '2026-09-09'),
  ('e9000000-0000-0000-0000-000000000004', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000001',  4, 'S1E4',       'Ruby Walks Out',       2700, '2026-09-10'),
  ('e9000000-0000-0000-0000-000000000005', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000001',  5, 'S1E5',       'The Winners',          3300, '2026-09-11'),
  ('e9000000-0000-0000-0000-000000000006', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000001',  6, 'S1 Reunion', 'Reunion: Ruby Speaks', 3600, '2026-09-18'),
  ('e9000000-0000-0000-0000-000000000007', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000002',  7, 'S2E1',       'New Villa, New Rules', 2700, '2027-01-11'),
  ('e9000000-0000-0000-0000-000000000008', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000002',  8, 'S2E2',       'Old Flames',           2700, '2027-01-12'),
  ('e9000000-0000-0000-0000-000000000009', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000002',  9, 'S2E3',       'Double Dumping',       2760, '2027-01-13'),
  ('e9000000-0000-0000-0000-00000000000a', '5e000000-0000-0000-0000-000000000001', '5ea00000-0000-0000-0000-000000000002', 10, 'S2E4',       'Final Vote',           3300, '2027-01-14');

-- ---------------------------------------------------------------------------
-- Test users. Rows mirror what GoTrue writes on email signup so password login works locally:
-- token columns must be '' rather than null, and each user needs an email identity.
-- ---------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'mid@scenetalk.test'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'fresh@scenetalk.test'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'finished@scenetalk.test'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, 'mod@scenetalk.test')
) as u (id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
       jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
       now(), now(), now()
from auth.users
where email like '%@scenetalk.test';

-- handle_new_user() has created placeholder profiles; give them real names and finish onboarding.
update public.profiles p set
  username     = v.username,
  display_name = v.display_name,
  role         = v.role::public.app_role,
  onboarded_at = now()
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'mid_viewer',      'Mia (mid-season)',    'user'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'fresh_viewer',    'Fred (not started)',  'user'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'finished_viewer', 'Fin (all caught up)', 'user'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, 'moderator',       'Mod Team',            'moderator')
) as v (id, username, display_name, role)
where p.id = v.id;

-- fresh and mod have no row on purpose: missing row == not started.
insert into public.viewer_progress
  (user_id, show_id, edition_id, episode_order, position_seconds, episode_completed) values
  ('a0000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001',
   'ed000000-0000-0000-0000-000000000001', 3, 1390, false),
  ('a0000000-0000-0000-0000-000000000003', '5e000000-0000-0000-0000-000000000001',
   'ed000000-0000-0000-0000-000000000001', 10, 0, true);
