-- Search must not leak locked episode titles or comments. Run with `npm run test:db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'mid-s@example.test'),
  ('00000000-0000-0000-0000-0000000000d2', 'done-s@example.test');
insert into public.shows (id, slug, title, source)
values ('10000000-0000-0000-0000-0000000000d0', 'search-show', 'Search Show', 'test fixture');
insert into public.episodes (id, show_id, episode_order, display_code, title) values
  ('30000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d0', 1, 'E1', 'Villa Arrivals'),
  ('30000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-0000000000d0', 2, 'E2', 'Villa Walkout'),
  ('30000000-0000-0000-0000-0000000000d3', '10000000-0000-0000-0000-0000000000d0', 3, 'E3', '100%_Winner');
insert into public.viewer_progress (user_id, show_id, episode_order, position_seconds, episode_completed) values
  ('00000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d0', 1, 100, false),
  ('00000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-0000000000d0', 3, 0, true);
-- Published by "screening" (no auth.uid()).
insert into public.comments (author_id, episode_id, body, status, spoiler_episode) values
  ('00000000-0000-0000-0000-0000000000d2', '30000000-0000-0000-0000-0000000000d3', 'zebra twist in E3', 'published', 3);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select is((select count(*)::int from public.search_episode_titles('villa')), 0,
  'mid in E1 cannot find the unfinished episode title');
select ok(not exists (select 1 from public.search_episode_titles('walkout')),
  'mid in E1 cannot find a later title by searching for it');
select ok(not exists (select 1 from public.comments where body ilike '%zebra%'),
  'mid cannot find a locked comment through text search');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}', true);
select is((select count(*)::int from public.search_episode_titles('villa')), 2,
  'a viewer further on finds both titles');
select is((select count(*)::int from public.search_episode_titles('%')), 0,
  'LIKE wildcards in the query are literal (single char is below the minimum)');
select is((select count(*)::int from public.search_episode_titles('0%_')), 1,
  'escaped wildcards match literally');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.search_episode_titles('villa')), 0,
  'signed out finds no episode titles');

select * from finish();
rollback;
