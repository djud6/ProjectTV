begin;
create extension if not exists pgtap with schema extensions;
select plan(4);
insert into auth.users (id, email) values
  ('a1000000-0000-0000-0000-000000000001', 'favourite-owner@example.test'),
  ('a1000000-0000-0000-0000-000000000002', 'favourite-other@example.test');
insert into public.shows (id, slug, title, source) values
  ('a2000000-0000-0000-0000-000000000001', 'favourite-test', 'Favourite test', 'test');
insert into public.favourite_shows (user_id, show_id) values
  ('a1000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000001', true);
select is((select count(*) from public.favourite_shows), 0::bigint, 'other viewer favourites are private');
select lives_ok($$insert into public.favourite_shows (user_id, show_id) values
  ('a1000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001')$$,
  'viewer can choose a favourite');
select throws_ok($$insert into public.favourite_shows (user_id, show_id) values
  ('a1000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000001')$$,
  '42501', 'new row violates row-level security policy for table "favourite_shows"', 'viewer cannot write another viewer favourites');
select is((select count(*) from public.viewer_progress), 0::bigint, 'choosing favourites never advances progress');
select * from finish();
rollback;
