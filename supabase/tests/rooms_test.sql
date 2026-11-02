-- Seed-backed PRD tests 8 and 11. Written but unrun: Docker unavailable.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
update public.profiles set role='creator' where id='a0000000-0000-0000-0000-000000000003';
insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
values('b3000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003',
 'a0000000-0000-0000-0000-000000000003','e9000000-0000-0000-0000-000000000001','Room',now(),'UTC','public','published');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select lives_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'host starts room');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select lives_ok($$select public.join_room('b3000000-0000-0000-0000-000000000001')$$,'viewer joins explicitly');
select is((select episode_order from public.viewer_progress where user_id=auth.uid()),3,'joining does not advance progress');
select lives_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','early')$$,'participant sends');
select is((select count(*) from public.chat_messages where body='early'),1::bigint,'accepted early message visible');
select throws_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000001','too fast')$$,'23514','Slow down','one second rate limit');
select throws_ok($$select public.room_host_action('b3000000-0000-0000-0000-000000000001','pause')$$,'42501','Host only','guest cannot moderate');
select throws_ok($$update public.events set room_seconds=500 where id='b3000000-0000-0000-0000-000000000001'$$,'42501',null,'position cannot be forged directly');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select lives_ok($$select public.room_host_action('b3000000-0000-0000-0000-000000000001','position',null,1500,'ed000000-0000-0000-0000-000000000001',3)$$,'host advances position');
select public.accept_room_position('b3000000-0000-0000-0000-000000000001');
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
select lives_ok($$select public.accept_room_position('b3000000-0000-0000-0000-000000000001')$$,'room opt-in explicit');
select is((select count(*) from public.chat_messages where body='later'),0::bigint,'opt-in cannot bypass saved SceneLock progress');
select is((select position_seconds from public.viewer_progress where user_id=auth.uid()),1390,'opt-in does not change saved progress');
-- With explicit saved progress, still require accepted position; existing accepted position now suffices.
update public.viewer_progress set position_seconds=1600 where user_id=auth.uid();
select is((select count(*) from public.chat_messages where body='later'),1::bigint,'message visible only with both progress and acceptance');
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
set local role authenticated;
select public.join_room('b3000000-0000-0000-0000-000000000002');
select public.room_host_action('b3000000-0000-0000-0000-000000000002','position',null,1500,'ed000000-0000-0000-0000-000000000001',3);
select public.accept_room_position('b3000000-0000-0000-0000-000000000002');
select lives_ok($$insert into public.chat_messages(event_id,body) values('b3000000-0000-0000-0000-000000000002','rewatch boundary')$$,'rewatch message sends');
select is((select spoiler_episode from public.chat_messages where body='rewatch boundary'),1,'rewatch uses event episode rather than room episode');
select ok((select spoiler_seconds is null from public.chat_messages where body='rewatch boundary'),'rewatch retains whole episode boundary');
reset role;
select ok(exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='chat_messages'),'chat enabled for Postgres Changes');
select * from finish();
rollback;
