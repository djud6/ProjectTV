begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
values
 ('b4000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004',
  'e9000000-0000-0000-0000-000000000001','Fixture 1',now()+interval '1 day','UTC','public','published'),
 ('b4000000-0000-0000-0000-000000000005','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004',
  'e9000000-0000-0000-0000-000000000005','Fixture 5',now()+interval '1 day','UTC','public','published');

update public.profiles set is_private = true where id='a0000000-0000-0000-0000-000000000004';
update public.profiles set is_private = false where id='a0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select throws_ok($$insert into public.follows(follower_id,followee_id,status)
 values(auth.uid(),'a0000000-0000-0000-0000-000000000004','accepted')$$,'42501',null,'cannot force acceptance');
insert into public.follows(follower_id,followee_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000004');
select is((select status from public.follows where follower_id=auth.uid() and followee_id='a0000000-0000-0000-0000-000000000004'),
 'pending','private follow starts pending');
update public.follows set status='accepted' where follower_id=auth.uid();
select ok(not public.is_following(auth.uid(),'a0000000-0000-0000-0000-000000000004'),'requester cannot approve');
select is_empty($$select id from public.following_events where host_id='a0000000-0000-0000-0000-000000000004'$$,'pending excluded');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select is_empty($$select 1 from public.follows where follower_id='a0000000-0000-0000-0000-000000000001'$$,'unrelated viewer cannot read');
insert into public.follows(follower_id,followee_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000004');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
delete from public.follows where follower_id='a0000000-0000-0000-0000-000000000002' and followee_id=auth.uid();
select is_empty($$select 1 from public.follows where follower_id='a0000000-0000-0000-0000-000000000002'$$,'declined request removed');
update public.follows set status='accepted' where follower_id='a0000000-0000-0000-0000-000000000001' and followee_id=auth.uid();
insert into public.follows(follower_id,followee_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000001');
select ok(public.is_following(auth.uid(),'a0000000-0000-0000-0000-000000000001'),'public follow accepted immediately');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select ok(public.is_following(auth.uid(),'a0000000-0000-0000-0000-000000000004'),'accepted request grants access');
select results_eq($$select id from public.following_events where host_id='a0000000-0000-0000-0000-000000000004'
  and id in ('b4000000-0000-0000-0000-000000000001','b4000000-0000-0000-0000-000000000005')$$,
  $$values ('b4000000-0000-0000-0000-000000000001'::uuid)$$,
  'behind viewer gets only the safe event via following_events');
insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000004');
select throws_ok($$insert into public.follows(follower_id,followee_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000004')$$,'42501',null,'blocker cannot follow');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
select throws_ok($$insert into public.follows(follower_id,followee_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000001')$$,'42501',null,'blocked user cannot follow');
reset role;
select is_empty($$select 1 from public.follows where follower_id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000004')
 and followee_id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000004')$$,'block physically removes both directions');
select * from finish();
rollback;
