-- A1 age gate in the database: an account that hasn't finished onboarding can save progress and
-- favourites (onboarding needs them) but can't create content or interactions via the raw API.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email) values
 ('a1900000-0000-4000-8000-000000000001','a19-new@example.test'),
 ('a1900000-0000-4000-8000-000000000002','a19-other@example.test');
update public.profiles set onboarded_at=now() where id='a1900000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.sub','a1900000-0000-4000-8000-000000000001',true);
select ok(public.is_suspended('a1900000-0000-4000-8000-000000000001'), 'a new account is restricted until onboarded');
select lives_ok($$insert into public.viewer_progress(user_id,show_id,episode_order,episode_completed)
  values(auth.uid(),'5e000000-0000-0000-0000-000000000001',1,true)$$, 'progress can be saved during onboarding');
select lives_ok($$insert into public.favourite_shows(user_id,show_id) values(auth.uid(),'5e000000-0000-0000-0000-000000000001')$$,
  'favourites can be saved during onboarding');
select throws_ok($$insert into public.comments(episode_id,body) values('e9000000-0000-0000-0000-000000000001','hello')$$,
  '42501', null, 'cannot comment before onboarding');
select throws_ok($$insert into public.follows(follower_id,followee_id) values(auth.uid(),'a1900000-0000-4000-8000-000000000002')$$,
  '42501', null, 'cannot follow before onboarding');
select throws_ok($$insert into public.reports(target_type,target_id,kind) values('profile','a1900000-0000-4000-8000-000000000002','spam')$$,
  '42501', null, 'cannot report before onboarding');
select lives_ok($$insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'a1900000-0000-4000-8000-000000000002')$$,
  'blocking stays available as a safety action');
reset role;

update public.profiles set onboarded_at=now() where id='a1900000-0000-4000-8000-000000000001';
delete from public.blocks where blocker_id='a1900000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','a1900000-0000-4000-8000-000000000001',true);
select ok(not public.is_suspended('a1900000-0000-4000-8000-000000000001'), 'onboarding lifts the restriction');
select lives_ok($$insert into public.comments(episode_id,body) values('e9000000-0000-0000-0000-000000000001','hello')$$,
  'can comment after onboarding');
select lives_ok($$insert into public.follows(follower_id,followee_id) values(auth.uid(),'a1900000-0000-4000-8000-000000000002')$$,
  'can follow after onboarding');
reset role;
select * from finish();
rollback;
