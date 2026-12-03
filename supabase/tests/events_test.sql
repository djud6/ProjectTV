-- Requires the fixed seed fixtures in docs/architecture.md. Docker unavailable on B's machine.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Moderator hosts public/private fixtures; finished viewer hosts a second private event.
insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status,invite_token,capacity) values
 ('b1000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000001','Safe public',now()+interval '1 day','UTC','public','published','b2000000-0000-0000-0000-000000000001',1),
 ('b1000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000005','Future spoiler',now()+interval '1 day','UTC','public','published','b2000000-0000-0000-0000-000000000002',null),
 ('b1000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000001','Private',now()+interval '1 day','UTC','private','published','b2000000-0000-0000-0000-000000000003',null),
 ('b1000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000005','Private future',now()+interval '1 day','UTC','private','published','b2000000-0000-0000-0000-000000000004',null);

set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select is((select count(*) from public.events where id='b1000000-0000-0000-0000-000000000001'),1::bigint,'public earlier episode visible');
select is((select count(*) from public.events where visibility='public' and starts_at>now()),1::bigint,'calendar does not leak future event');
select is((select count(*) from public.events where id='b1000000-0000-0000-0000-000000000002'),0::bigint,'detail/metadata query cannot retrieve future event');
select is((select count(*) from public.events where id='b1000000-0000-0000-0000-000000000003'),0::bigint,'private event cannot be listed without membership');
select is((select count(*) from public.event_by_invite('b2000000-0000-0000-0000-000000000003')),1::bigint,'correct token grants private access');
select is((select count(*) from public.event_by_invite('b2000000-0000-0000-0000-000000000004')),0::bigint,'token cannot bypass SceneLock');
select is((select count(*) from public.event_by_invite('b2000000-0000-0000-0000-000000000099')),0::bigint,'unknown token reveals nothing');
select throws_ok($$select invite_token from public.events$$,'42501',null,'invite tokens are not enumerable');
select throws_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000003')$$,'42501','Unavailable','private RSVP requires token');
select throws_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000004','b2000000-0000-0000-0000-000000000004')$$,'42501','Unavailable','RSVP token cannot bypass SceneLock');
select lives_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000003','b2000000-0000-0000-0000-000000000003')$$,'invitee can RSVP');
select is((select count(*) from public.events where id='b1000000-0000-0000-0000-000000000003'),1::bigint,'RSVP member can reopen detail without token');
select lives_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000003')$$,'duplicate RSVP is idempotent');
select lives_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000001')$$,'public RSVP succeeds');
select throws_ok($$insert into public.events(host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status) values(auth.uid(),auth.uid(),'e9000000-0000-0000-0000-000000000001','Unauthorized public',now(),'UTC','public','pending')$$,'42501',null,'ordinary user cannot create public event');
select lives_ok($$insert into public.events(host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status) values(auth.uid(),auth.uid(),'e9000000-0000-0000-0000-000000000001','My private',now(),'UTC','private','pending')$$,'ordinary user can create private event');
select throws_ok($$insert into public.events(host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
 values(auth.uid(),auth.uid(),'e9000000-0000-0000-0000-000000000001','Direct publish',now(),'UTC','private','published')$$,'42501',null,'client private insert cannot self-publish');
select is((select status::text from public.events where title='My private'),'pending','host can read own pending event');
select throws_ok($$update public.events set visibility='public' where title='My private'$$,'42501',null,'ordinary user cannot promote private event to public');
select is((select spoiler_episode from public.events where title='My private'),0,'database assigns previous episode boundary');
select ok((select spoiler_seconds is null from public.events where title='My private'),'whole episode boundary until screening');
select is((select episode_order from public.viewer_progress where user_id=auth.uid()),3,'RSVP never advances progress');

select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select throws_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000001')$$,'23514','Event is full','capacity is enforced');

-- Viewer-side block revokes token, membership and public interactions.
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000004');
select is((select count(*) from public.event_by_invite('b2000000-0000-0000-0000-000000000003')),0::bigint,'viewer block revokes token access');
select is((select count(*) from public.events where id='b1000000-0000-0000-0000-000000000003'),0::bigint,'block revokes existing member access');
select throws_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000001')$$,'42501','Unavailable','viewer block prevents public RSVP');
select throws_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000003','b2000000-0000-0000-0000-000000000003')$$,'42501','Unavailable','viewer block prevents private RSVP');
delete from public.blocks where blocker_id=auth.uid();
reset role;
insert into public.blocks(blocker_id,blocked_id) values('a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select is((select count(*) from public.event_by_invite('b2000000-0000-0000-0000-000000000003')),0::bigint,'host block revokes token access');
select throws_ok($$select public.rsvp_event('b1000000-0000-0000-0000-000000000003','b2000000-0000-0000-0000-000000000003')$$,'42501','Unavailable','host block prevents RSVP');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select is((select count(*) from public.events where spoiler_episode>0),0::bigint,'not started viewer receives no later episode events');
select is((select count(*) from public.events where id='b1000000-0000-0000-0000-000000000001'),1::bigint,'first episode event is show-level');
select is((select count(*) from public.event_by_invite('b2000000-0000-0000-0000-000000000003')),1::bigint,'fresh viewer can open first episode invite');

select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
select lives_ok($$insert into public.events(host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status) values(auth.uid(),auth.uid(),'e9000000-0000-0000-0000-000000000001','Moderator public',now(),'UTC','public','pending')$$,'moderator can create public events');
select is((select count(*) from public.events where title='My private'),1::bigint,'moderator can review a pending event');
select lives_ok($$select public.moderate_content('event','b1000000-0000-0000-0000-000000000001',
 'reclassify','Raise boundary',3,42,'ed000000-0000-0000-0000-000000000001')$$,'moderator can reclassify event');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select is((select count(*) from public.events where id='b1000000-0000-0000-0000-000000000001'),0::bigint,'guest behind reclassified boundary cannot read event');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
select throws_ok($$update public.events set title='Unscreened edit'
 where id='b1000000-0000-0000-0000-000000000001'$$,'42501',null,'published event must return to pending on client edit');
select lives_ok($$select public.room_host_action('b1000000-0000-0000-0000-000000000001','cancel')$$,'host can cancel event through audited RPC');
select is((select event_status from public.events where id='b1000000-0000-0000-0000-000000000001'),'cancelled','cancelled event remains visible');
select lives_ok($$update public.events set status='pending',title='Edited title'
 where id='b1000000-0000-0000-0000-000000000001'$$,'host can re-pend a published event');
select results_eq($$select spoiler_episode,spoiler_seconds,spoiler_edition_id from public.events
 where id='b1000000-0000-0000-0000-000000000001'$$,
 $$values(3,42,'ed000000-0000-0000-0000-000000000001'::uuid)$$,'lifecycle and text edits preserve moderator boundary');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select is((select count(*) from public.events where title='Moderator public'),0::bigint,'pending public event hidden from guests');
reset role;
update public.profiles set role='creator' where id='a0000000-0000-0000-0000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select lives_ok($$insert into public.events(host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status) values(auth.uid(),auth.uid(),'e9000000-0000-0000-0000-000000000001','Creator public',now(),'UTC','public','pending')$$,'creator can create public events');
reset role;
update public.profiles set role='admin' where id='a0000000-0000-0000-0000-000000000003';
set local role authenticated;
select lives_ok($$insert into public.events(host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status) values(auth.uid(),auth.uid(),'e9000000-0000-0000-0000-000000000001','Admin public',now(),'UTC','public','pending')$$,'admin can create public events');
select throws_ok($$update public.events set status='published' where title='Admin public'$$,'42501',null,'host cannot change moderation status through client');
reset role;
update public.events set status='quarantined' where id='b1000000-0000-0000-0000-000000000003';
update public.events set status='removed' where id='b1000000-0000-0000-0000-000000000004';
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
with edited as (update public.events set status='pending',title='Retry'
 where id in ('b1000000-0000-0000-0000-000000000003','b1000000-0000-0000-0000-000000000004') returning id)
select is(count(*),0::bigint,'host cannot re-pend quarantined or removed events') from edited;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select is((select count(*) from public.event_by_invite('b2000000-0000-0000-0000-000000000003')),0::bigint,'token never returns quarantined content even for moderator');
reset role;

-- Founder first-watch decision: previous episode entry, explicit room-only progress.
reset role;
update public.viewer_progress set episode_order=4,position_seconds=0,episode_completed=true
 where user_id='a0000000-0000-0000-0000-000000000001';
insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status,spoiler_mode,event_status)
select ('b4000000-0000-0000-0000-00000000000'||n)::uuid,
 'a0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000003',
 ('e9000000-0000-0000-0000-00000000000'||case when n=2 then 6 else 5 end)::uuid,
 'Spoiler-free party',now(),'UTC','public','published',case when n=3 then 'rewatch' else 'first_watch' end,'live'
from generate_series(1,3) n;
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select is((select count(*) from public.events where id='b4000000-0000-0000-0000-000000000001'),1::bigint,'finished E4 sees E5 event');
select is((select count(*) from public.events where id='b4000000-0000-0000-0000-000000000002'),0::bigint,'finished E4 cannot see E6 event');
select lives_ok($$select public.join_room('b4000000-0000-0000-0000-000000000001')$$,'finished E4 joins E5 room');
select throws_ok($$select public.join_room('b4000000-0000-0000-0000-000000000002')$$,'42501','Room unavailable','finished E4 cannot join E6');

reset role;
select * from finish();
rollback;
