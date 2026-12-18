-- A7: comment hourly cap (the per-minute cap is covered in comments_test.sql).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email) values ('a7100000-0000-4000-8000-000000000001','a71@example.test');
update public.profiles set onboarded_at=now() where onboarded_at is null;
insert into public.shows(id,slug,title,source) values('a7100000-0000-4000-8000-000000000010','a71-fixture','Fixture','test');
insert into public.seasons(id,show_id,season_number) values('a7100000-0000-4000-8000-000000000012','a7100000-0000-4000-8000-000000000010',1);
insert into public.episodes(id,show_id,season_id,episode_order,display_code) values('a7100000-0000-4000-8000-000000000013','a7100000-0000-4000-8000-000000000010','a7100000-0000-4000-8000-000000000012',1,'S1E1');
-- 60 comments spread over the last hour (older than a minute, so only the hourly cap applies).
insert into public.comments(show_id,episode_id,spoiler_episode,author_id,body,created_at)
select 'a7100000-0000-4000-8000-000000000010','a7100000-0000-4000-8000-000000000013',1,'a7100000-0000-4000-8000-000000000001','c'||n, now()-make_interval(mins=>2+n%50)
from generate_series(1,60) n;
set local role authenticated;
select set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000001',true);
select throws_ok($$insert into public.comments(episode_id,body) values('a7100000-0000-4000-8000-000000000013','one more')$$,
  'P0001', 'comment rate limit exceeded', 'the 61st comment in an hour is refused');
reset role;
update public.comments set created_at = now() - interval '2 hours' where author_id='a7100000-0000-4000-8000-000000000001';
set local role authenticated;
select lives_ok($$insert into public.comments(episode_id,body) values('a7100000-0000-4000-8000-000000000013','later')$$,
  'posting resumes once the hour has passed');
select * from finish();
rollback;
