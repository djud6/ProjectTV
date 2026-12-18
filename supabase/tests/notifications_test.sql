begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
select id,'a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004',
  episode,'Test event',now()+interval '10 minutes','UTC','public','published'
from (values
  ('b5000000-0000-0000-0000-000000000001'::uuid,'e9000000-0000-0000-0000-000000000001'::uuid),
  ('b5000000-0000-0000-0000-000000000002','e9000000-0000-0000-0000-000000000002')
) as fixtures(id,episode);

set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select public.rsvp_event('b5000000-0000-0000-0000-000000000001');
select public.rsvp_event('b5000000-0000-0000-0000-000000000002');
insert into public.event_reminders(event_id) values
 ('b5000000-0000-0000-0000-000000000001'),('b5000000-0000-0000-0000-000000000002');
select throws_ok($$insert into public.notifications default values$$,'42501',null,'clients cannot insert');
select throws_ok($$select public.enqueue_event_reminders()$$,'42501',null,'clients cannot run job');
reset role;

-- Store a stricter boundary than the current target to isolate the inbox policy.
set local role service_role;
insert into public.notifications(user_id,kind,target_id,actor_id,show_id,spoiler_episode)
select 'a0000000-0000-0000-0000-000000000001','event_reminder',id,host_id,show_id,1
from public.events where id='b5000000-0000-0000-0000-000000000001';
reset role;
select is((select count(*) from public.notifications),1::bigint,'service fixture exists before rollback');
delete from public.viewer_progress where user_id='a0000000-0000-0000-0000-000000000001';
select public.enqueue_event_reminders();
select public.enqueue_event_reminders();
select is((select count(*) from public.notifications where target_id='b5000000-0000-0000-0000-000000000002'),
 0::bigint,'locked RSVP never enqueued');
select is((select count(*) from public.event_reminders where sent_at is not null),1::bigint,'only delivered reminder marked sent');

set local role authenticated;
select is((select count(*) from public.notifications where spoiler_episode=1),0::bigint,'stored boundary hides service row after rollback');
select is((select count(*) from public.notifications),1::bigint,'visible reminder delivered once');
select throws_ok($$update public.notifications set kind='mention'$$,'42501',null,'only read_at writable');
update public.notifications set read_at=now();
select is((select count(*) from public.notifications where read_at is null),0::bigint,'badge clears');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select is((select count(*) from public.notifications),0::bigint,'other inbox private');
select is((select count(*) from public.event_reminders),0::bigint,'other preferences private');
reset role;
insert into public.blocks(blocker_id,blocked_id) values
 ('a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001');
update public.event_reminders set sent_at=null, sent_for_starts_at=null;
select public.enqueue_event_reminders();
select is((select count(*) from public.notifications),2::bigint,'host block prevents delivery');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select is((select count(*) from public.notifications),0::bigint,'host block hides earlier delivery');
reset role;
select * from finish();
rollback;
