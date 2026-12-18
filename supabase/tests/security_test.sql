-- A7 security pass: API roles can't probe other users' progress.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email) values
 ('a7200000-0000-4000-8000-000000000001','a72-1@example.test'),
 ('a7200000-0000-4000-8000-000000000002','a72-2@example.test');
insert into public.shows(id,slug,title,source) values('a7200000-0000-4000-8000-000000000010','a72-fixture','Fixture','test');
insert into public.viewer_progress(user_id,show_id,episode_order,episode_completed)
values('a7200000-0000-4000-8000-000000000002','a7200000-0000-4000-8000-000000000010',5,true);

set local role authenticated;
select set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000001',true);
select throws_ok($$select public.scenelock_can_view('a7200000-0000-4000-8000-000000000002','a7200000-0000-4000-8000-000000000010',null,5,null)$$,
  '42501', null, 'a user cannot ask whether someone else can view an episode');
select ok(not public.scenelock_visible('a7200000-0000-4000-8000-000000000010',null,5,null), 'scenelock_visible still answers for the caller (not started: E5 hidden)');
select ok(public.scenelock_visible('a7200000-0000-4000-8000-000000000010',null,0,null), 'scenelock_visible: show-level content visible');
select set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000002',true);
select ok(public.scenelock_visible('a7200000-0000-4000-8000-000000000010',null,5,null), 'scenelock_visible uses the caller''s own progress');
reset role;
set local role anon;
select throws_ok($$select public.scenelock_can_view(null,'a7200000-0000-4000-8000-000000000010',null,0,null)$$,
  '42501', null, 'anon cannot call scenelock_can_view');
select ok(public.scenelock_visible('a7200000-0000-4000-8000-000000000010',null,0,null), 'anon still gets show-level visibility');
reset role;
select * from finish();
rollback;
