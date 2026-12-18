-- Episode titles are spoilers: API roles can't read episodes.title, and visible_episode_titles
-- returns only titles up to the viewer's progress. Run with `npm run test:db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'mid-titles@example.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'fresh-titles@example.test');

insert into public.shows (id, slug, title, source)
values ('10000000-0000-0000-0000-0000000000f1', 'titles-show', 'Titles Show', 'test fixture');
insert into public.episodes (id, show_id, episode_order, display_code, title) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-0000000000f1', 1, 'E1', 'Arrivals'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-0000000000f1', 2, 'E2', 'Current Episode'),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-0000000000f1', 3, 'E3', 'Spoiler Title');

-- mid is part-way through E2; fresh has no progress row.
insert into public.viewer_progress (user_id, show_id, episode_order, position_seconds) values
  ('00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000f1', 2, 300);

-- Signed in as mid
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select throws_ok(
  $$ select title from public.episodes where show_id = '10000000-0000-0000-0000-0000000000f1' $$,
  '42501', null, 'authenticated cannot read episodes.title directly');
select lives_ok(
  $$ select id, episode_order, display_code from public.episodes $$,
  'authenticated can read non-spoiler episode columns');
select is(
  (select count(*)::int from public.visible_episode_titles('10000000-0000-0000-0000-0000000000f1')),
  1, 'mid in E2 sees the completed E1 title only');
select ok(
  not exists (select 1 from public.visible_episode_titles('10000000-0000-0000-0000-0000000000f1')
              where title = 'Spoiler Title'),
  'mid in E2 does not get the E3 title');

-- Signed in as fresh (not started)
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select is(
  (select count(*)::int from public.visible_episode_titles('10000000-0000-0000-0000-0000000000f1')),
  0, 'not started sees no titles');

-- Signed out
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select title from public.episodes $$,
  '42501', null, 'anon cannot read episodes.title directly');
select throws_ok(
  $$ select * from public.episodes $$,
  '42501', null, 'select * fails too, so callers must list columns');
select is(
  (select count(*)::int from public.visible_episode_titles('10000000-0000-0000-0000-0000000000f1')),
  0, 'signed out sees no titles');

select * from finish();
rollback;
