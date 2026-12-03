-- Seed-backed PRD tests 8 and 11. Written but unrun: Docker unavailable.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select ok(to_regprocedure('public.accept_room_position(uuid)') is null,'legacy RPC cannot accept an undisplayed position');
update public.profiles set role='creator' where id='a0000000-0000-0000-0000-000000000003';
insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
values('b3000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003',
 'a0000000-0000-0000-0000-000000000003','e9000000-0000-0000-0000-000000000003','Room',now(),'UTC','public','published');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select lives_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'host starts room');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select lives_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'viewer joins explicitly');
select is((select episode_order from public.viewer_progress where user_id=auth.uid()),3,'joining does not advance progress');
select public.accept_room_position('b3000000-0000-0000-0000-000000000001',3,0,null);
select lives_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','early')$$,'participant sends');
select is((select count(*) from public.chat_messages where body='early'),1::bigint,'accepted early message visible');
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','too fast')$$,'23514','Slow down','one second rate limit');
select throws_ok($$select public.room_host_action('b3000000-0000-0000-0000-000000000001','pause')$$,'42501','Host only','guest cannot moderate');
select throws_ok($$update public.events set room_seconds=500 where id='b3000000-0000-0000-0000-000000000001'$$,'42501',null,'position cannot be forged directly');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select lives_ok($$select public.room_host_action('b3000000-0000-0000-0000-000000000001','position',null,1500,'ed000000-0000-0000-0000-000000000001',3)$$,'host advances position');
select public.accept_room_position('b3000000-0000-0000-0000-000000000001',3,1500,'ed000000-0000-0000-0000-000000000001');
-- Grant forged boundary input only within this rolled-back test: even if a grant regresses,
-- the trigger must overwrite it (production only grants event_id/body).
reset role;
grant insert(show_id,spoiler_episode,spoiler_seconds,author_id,status) on public.chat_messages to authenticated;
set local role authenticated;
select lives_ok($$insert into public.chat_messages(event_id,body,show_id,spoiler_episode,spoiler_seconds,author_id,status)
 values('b3000000-0000-0000-0000-000000000001','later','5e000000-0000-0000-0000-000000000001',0,0,'a0000000-0000-0000-0000-000000000001','pending')$$,'forged boundary overridden');
select is((select spoiler_episode from public.chat_messages where body='later'),3,'trigger stamps actual episode');
select is((select spoiler_seconds from public.chat_messages where body='later'),1500,'trigger stamps actual seconds');
select is((select author_id from public.chat_messages where body='later'),auth.uid(),'trigger stamps actual author');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select is((select count(*) from public.chat_messages where body='later'),0::bigint,'PRD 11: participant behind position cannot retrieve later message');
update public.viewer_progress set position_seconds=1600 where user_id=auth.uid();
select is((select count(*) from public.chat_messages where body='later'),0::bigint,'saved progress alone cannot bypass unaccepted room position');
update public.viewer_progress set position_seconds=1390 where user_id=auth.uid();
select throws_ok($$select public.accept_room_position('b3000000-0000-0000-0000-000000000001',3,0,null)$$,'PT409','Room position changed','stale consent rejected');
select throws_ok($$select public.accept_room_position('b3000000-0000-0000-0000-000000000001',3,0,'ed000000-0000-0000-0000-000000000001')$$,'PT409','Room position changed','seconds mismatch rejected');
select throws_ok($$select public.accept_room_position('b3000000-0000-0000-0000-000000000001',3,1500,null)$$,'PT409','Room position changed','edition mismatch rejected');
select throws_ok($$select public.accept_room_position('b3000000-0000-0000-0000-000000000001',2,1500,'ed000000-0000-0000-0000-000000000001')$$,'PT409','Room position changed','episode mismatch rejected');
select is((select count(*) from public.chat_messages where body='later'),0::bigint,'rejected consent does not unlock later chat');
select lives_ok($$select public.accept_room_position('b3000000-0000-0000-0000-000000000001',3,1500,'ed000000-0000-0000-0000-000000000001')$$,'room opt-in explicit');
select is((select count(*) from public.chat_messages where body='later'),1::bigint,'explicit opt-in unlocks first-watch chat beyond saved progress');
select is((select position_seconds from public.viewer_progress where user_id=auth.uid()),1390,'opt-in does not change saved progress');
-- With explicit saved progress, still require accepted position; existing accepted position now suffices.
update public.viewer_progress set position_seconds=1600 where user_id=auth.uid();
select is((select count(*) from public.chat_messages where body='later'),1::bigint,'accepted message remains visible after saved progress changes');
insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000003');
select is((select count(*) from public.chat_messages),0::bigint,'blocking host hides chat');
select throws_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'42501','Room unavailable','blocking prevents join');
delete from public.blocks where blocker_id=auth.uid();
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000001');
select is((select count(*) from public.chat_messages where body='early'),0::bigint,'author-side block hides other participant messages');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select is((select count(*) from public.chat_messages where body='later'),0::bigint,'reverse block hides messages too');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
delete from public.blocks where blocker_id=auth.uid();
select public.room_host_action('b3000000-0000-0000-0000-000000000001','mute','a0000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','muted')$$,'42501','You are muted','muted user cannot post');
reset role;
update public.room_participants set muted_until=clock_timestamp()-interval '1 minute' where user_id='a0000000-0000-0000-0000-000000000001';
update public.chat_messages set created_at=clock_timestamp()-interval '2 minutes';
set local role authenticated;
select lives_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','mute expired')$$,'expired mute permits posting');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select public.room_host_action('b3000000-0000-0000-0000-000000000001','ban','a0000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select throws_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'42501','Room unavailable','PRD 8: banned user cannot rejoin');
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','banned')$$,'42501','Chat unavailable','banned user cannot post');
select is((select count(*) from public.chat_messages),0::bigint,'banned participant cannot replay history');
reset role;
update public.room_participants set banned=false where user_id='a0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select public.room_host_action('b3000000-0000-0000-0000-000000000001','remove','a0000000-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select throws_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'42501','Room unavailable','removed user cannot rejoin');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select public.room_host_action('b3000000-0000-0000-0000-000000000001','pause');
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','paused')$$,'42501','Chat unavailable','pause enforced in database');
select public.room_host_action('b3000000-0000-0000-0000-000000000001','resume');
reset role;
update public.chat_messages set created_at=clock_timestamp()-interval '2 minutes';
set local role authenticated;
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001',repeat('x',2001))$$,'23514',null,'DB length cap');
-- Seed a burst without waiting for wall time; the production trigger remains enabled for the assertion.
reset role;
alter table public.chat_messages disable trigger prepare_chat_message;
insert into public.chat_messages(event_id,show_id,spoiler_episode,spoiler_seconds,author_id,status,body,created_at)
select 'b3000000-0000-0000-0000-000000000001','5e000000-0000-0000-0000-000000000001',3,1500,
 'a0000000-0000-0000-0000-000000000003','published','rate fixture',clock_timestamp()-interval '10 seconds' from generate_series(1,20);
alter table public.chat_messages enable trigger prepare_chat_message;
set local role authenticated;
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','over minute limit')$$,'23514','Slow down','20 messages per rolling minute');
select public.room_host_action('b3000000-0000-0000-0000-000000000001','close');
select throws_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'42501','Room unavailable','closed room cannot be joined');
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','closed')$$,'42501','Chat unavailable','closed room cannot be posted to');
reset role;
select is((select count(*) from public.audit_events where target_id='b3000000-0000-0000-0000-000000000001' and action like 'room.%'),8::bigint,'start, position, mute, ban, remove, pause, resume, close audited');
update public.chat_messages set created_at=clock_timestamp()-interval '2 minutes';
insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status,spoiler_mode)
values('b3000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003',
 'a0000000-0000-0000-0000-000000000003','e9000000-0000-0000-0000-000000000001','Rewatch',now(),'UTC','public','published','rewatch');
update public.events set spoiler_episode=1,spoiler_seconds=42,spoiler_edition_id='ed000000-0000-0000-0000-000000000001'
 where id='b3000000-0000-0000-0000-000000000002';
set local role authenticated;
select public.join_room('b3000000-0000-0000-0000-000000000002');
select public.room_host_action('b3000000-0000-0000-0000-000000000002','position',null,1500,'ed000000-0000-0000-0000-000000000001',1);
select public.accept_room_position('b3000000-0000-0000-0000-000000000002',1,1500,'ed000000-0000-0000-0000-000000000001');
select lives_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000002','rewatch boundary')$$,'rewatch message sends');
select is((select spoiler_episode from public.chat_messages where body='rewatch boundary'),1,'rewatch uses event episode rather than room episode');
select ok((select spoiler_seconds is null from public.chat_messages where body='rewatch boundary'),'rewatch retains whole episode boundary after event reclassification');
reset role;
update public.chat_messages set status='removed' where body='rewatch boundary';
set local role authenticated;
select is((select count(*) from public.chat_messages where body='rewatch boundary'),0::bigint,'host cannot see removed message');
select throws_ok($$update public.events set status='pending',spoiler_mode='first_watch'
 where id='b3000000-0000-0000-0000-000000000002'$$,'22023','Spoiler mode cannot change after chat starts','even removed chat pins rewatch gating');
reset role;
select ok(exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='chat_messages'),'chat enabled for Postgres Changes');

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
alter table public.chat_messages disable trigger prepare_chat_message;
insert into public.chat_messages(event_id,show_id,spoiler_episode,spoiler_seconds,status,author_id,body)
select 'b4000000-0000-0000-0000-000000000001','5e000000-0000-0000-0000-000000000001',5,s,'published',
 'a0000000-0000-0000-0000-000000000003','first watch '||s from (values(600),(900)) v(s);
insert into public.chat_messages(event_id,show_id,spoiler_episode,status,author_id,body)
values('b4000000-0000-0000-0000-000000000003','5e000000-0000-0000-0000-000000000001',5,'published',
 'a0000000-0000-0000-0000-000000000003','rewatch E5');
alter table public.chat_messages enable trigger prepare_chat_message;
set local role authenticated;
select is((select count(*) from public.chat_messages where event_id='b4000000-0000-0000-0000-000000000001'),0::bigint,'joining without acceptance reads nothing');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select public.room_host_action('b4000000-0000-0000-0000-000000000001','position',null,600,null,5);
select throws_ok($$select public.room_host_action('b4000000-0000-0000-0000-000000000001','position',null,0,null,6)$$,'22023','Invalid position','host cannot move past event episode');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select public.accept_room_position('b4000000-0000-0000-0000-000000000001',5,600,null);
select is((select count(*) from public.chat_messages where body='first watch 600'),1::bigint,'accepted E5 10:00 reads 10:00');
select is((select count(*) from public.chat_messages where body='first watch 900'),0::bigint,'accepted E5 10:00 cannot read 15:00');
select is((select episode_order from public.viewer_progress where user_id=auth.uid()),4,'accept keeps saved episode');
select is((select position_seconds from public.viewer_progress where user_id=auth.uid()),0,'accept keeps saved seconds');
select ok((select episode_completed from public.viewer_progress where user_id=auth.uid()),'accept keeps saved completion');
select public.join_room('b4000000-0000-0000-0000-000000000003');
select public.accept_room_position('b4000000-0000-0000-0000-000000000003',5,0,null);
select is((select count(*) from public.chat_messages where body='rewatch E5'),0::bigint,'rewatch acceptance cannot bypass saved progress');
update public.viewer_progress set episode_order=5,episode_completed=true where user_id=auth.uid();
select is((select count(*) from public.chat_messages where body='rewatch E5'),1::bigint,'rewatch visible once saved episode is completed');
update public.viewer_progress set episode_order=4,episode_completed=true where user_id=auth.uid();
select public.leave_room('b4000000-0000-0000-0000-000000000001');
select is((select count(*) from public.chat_messages where body='first watch 600'),0::bigint,'accepted chat cannot be retrieved after leaving room');
select public.join_room('b4000000-0000-0000-0000-000000000001');
select is((select count(*) from public.chat_messages where body='first watch 600'),0::bigint,'rejoining requires fresh explicit acceptance');
reset role;
select * from finish();
rollback;
