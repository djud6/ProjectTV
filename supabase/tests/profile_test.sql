-- A1: profile settings columns, avatar paths, private-profile activity and account deletion.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email) values
 ('a1000000-0000-4000-8000-000000000001','a1-owner@example.test'),
 ('a1000000-0000-4000-8000-000000000002','a1-viewer@example.test'),
 ('a1000000-0000-4000-8000-000000000003','a1-follower@example.test');
update public.profiles set onboarded_at=now() where onboarded_at is null;
insert into public.shows(id,slug,title,source) values('a1000000-0000-4000-8000-000000000010','a1-fixture','Fixture','test');
insert into public.favourite_shows(user_id,show_id) values('a1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000010');

set local role authenticated;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);

select throws_ok($$update public.profiles set bio='S1E9: she wins' where id='a1000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'users cannot write bio directly (it skips spoiler screening)');
select throws_ok($$update public.profiles set display_name='x' where id='a1000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'users cannot write display_name directly');
select throws_ok($$update public.profiles set avatar_url='a1000000-0000-4000-8000-000000000001/a.png' where id='a1000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'users cannot write avatar_url directly');
select throws_ok($$update public.profiles set onboarded_at=now(), age_confirmed_at=now() where id='a1000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'users cannot mark themselves onboarded or age-checked (the onboarding action does)');
select throws_ok($$update public.profiles set username='S1E9_spoiler' where id='a1000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'users cannot change their username directly (it skips screening)');
select lives_ok($$update public.profiles set is_private=true where id='a1000000-0000-4000-8000-000000000001'$$,
  'users can toggle their own privacy');
select ok(public.profile_activity_visible('a1000000-0000-4000-8000-000000000001'), 'owner sees own activity');
select is((select count(*)::int from public.profile_favourite_shows('a1000000-0000-4000-8000-000000000001')), 1, 'owner sees own favourites');

select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
select ok(not public.profile_activity_visible('a1000000-0000-4000-8000-000000000001'), 'non-follower cannot see private activity');
select is((select count(*)::int from public.profile_favourite_shows('a1000000-0000-4000-8000-000000000001')), 0, 'non-follower gets no favourites from a private profile');
select is((select count(*)::int from public.favourite_shows where user_id='a1000000-0000-4000-8000-000000000001'), 0, 'favourites table stays owner-only');

-- An accepted follower can see it.
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000003',true);
insert into public.follows(follower_id,followee_id) values('a1000000-0000-4000-8000-000000000003','a1000000-0000-4000-8000-000000000001');
select ok(not public.profile_activity_visible('a1000000-0000-4000-8000-000000000001'), 'pending follower cannot see private activity');
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
update public.follows set status='accepted' where follower_id='a1000000-0000-4000-8000-000000000003';
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000003',true);
select ok(public.profile_activity_visible('a1000000-0000-4000-8000-000000000001'), 'accepted follower sees private activity');

-- Public profiles: visible unless blocked.
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
update public.profiles set is_private=false where id='a1000000-0000-4000-8000-000000000001';
insert into public.blocks(blocker_id,blocked_id) values('a1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
select ok(not public.profile_activity_visible('a1000000-0000-4000-8000-000000000001'), 'blocked viewer cannot see public activity');

reset role;
set local role anon;
select throws_ok($$select public.profile_activity_visible('a1000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'signed-out visitors cannot query activity');
reset role;

select throws_ok($$update public.profiles set avatar_url='https://evil.example/pixel.png' where id='a1000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'avatar_url must be a path in the owner''s avatar folder');
select throws_ok($$update public.profiles set avatar_url='a1000000-0000-4000-8000-000000000002/a.png' where id='a1000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'avatar_url cannot point at another user''s folder');
select lives_ok($$update public.profiles set avatar_url='a1000000-0000-4000-8000-000000000001/abc_1.webp' where id='a1000000-0000-4000-8000-000000000001'$$,
  'own avatar path is accepted');

-- Account deletion blanks comments and cascades the rest.
insert into public.editions(id,show_id,name,is_default) values('a1000000-0000-4000-8000-000000000011','a1000000-0000-4000-8000-000000000010','Main',true);
insert into public.seasons(id,show_id,season_number) values('a1000000-0000-4000-8000-000000000012','a1000000-0000-4000-8000-000000000010',1);
insert into public.episodes(id,show_id,season_id,episode_order,display_code) values('a1000000-0000-4000-8000-000000000013','a1000000-0000-4000-8000-000000000010','a1000000-0000-4000-8000-000000000012',1,'S1E1');
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
insert into public.comments(id,show_id,episode_id,spoiler_episode,author_id,body,status)
values('a1000000-0000-4000-8000-000000000020','a1000000-0000-4000-8000-000000000010','a1000000-0000-4000-8000-000000000013',1,'a1000000-0000-4000-8000-000000000001','my words','published');
delete from auth.users where id='a1000000-0000-4000-8000-000000000001';
select ok(not exists(select 1 from public.profiles where id='a1000000-0000-4000-8000-000000000001'), 'profile is deleted with the auth user');
select is((select body from public.comments where id='a1000000-0000-4000-8000-000000000020'), null, 'comment text is removed');
select is((select author_id from public.comments where id='a1000000-0000-4000-8000-000000000020'), null, 'comment is no longer linked to the account');
select ok(not exists(select 1 from public.favourite_shows where user_id='a1000000-0000-4000-8000-000000000001'), 'favourites are deleted');
select ok(not exists(select 1 from public.follows where followee_id='a1000000-0000-4000-8000-000000000001'), 'follows are deleted');
select ok(exists(select 1 from public.audit_events where action='account.delete' and target_id='a1000000-0000-4000-8000-000000000001'), 'deletion is audited');

select * from finish();
rollback;
