begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
values ('b5000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000004',
  'a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000001',
  'Test event',now()+interval '10 minutes','UTC','public','published');

set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select public.rsvp_event('b5000000-0000-0000-0000-000000000003');
insert into public.event_reminders(event_id) values ('b5000000-0000-0000-0000-000000000003');
reset role;

select public.enqueue_event_reminders();
select is((select count(*) from public.notifications where target_id='b5000000-0000-0000-0000-000000000003'),
  1::bigint,'original reminder delivered');

update public.events set starts_at=starts_at where id='b5000000-0000-0000-0000-000000000003';
select ok((select sent_at is not null from public.event_reminders
  where event_id='b5000000-0000-0000-0000-000000000003'),'unchanged time preserves delivery');

update public.events set starts_at=now()+interval '1 hour' where id='b5000000-0000-0000-0000-000000000003';
select ok((select sent_at is null from public.event_reminders
  where event_id='b5000000-0000-0000-0000-000000000003'),'rescheduling resets delivery');
select public.enqueue_event_reminders();
select is((select count(*) from public.notifications where target_id='b5000000-0000-0000-0000-000000000003'),
  1::bigint,'no early delivery outside the new window');

update public.events set starts_at=now()+interval '12 minutes' where id='b5000000-0000-0000-0000-000000000003';
select public.enqueue_event_reminders();
select public.enqueue_event_reminders();
select is((select count(*) from public.notifications where target_id='b5000000-0000-0000-0000-000000000003'),
  2::bigint,'new start time gets exactly one more reminder');

-- Reproduce the committed state when an old worker finishes after rescheduling.
update public.events set starts_at=now()+interval '14 minutes' where id='b5000000-0000-0000-0000-000000000003';
update public.event_reminders set sent_at=now(), sent_for_starts_at=now()+interval '12 minutes'
where event_id='b5000000-0000-0000-0000-000000000003';
select public.enqueue_event_reminders();
select is((select count(*) from public.notifications where target_id='b5000000-0000-0000-0000-000000000003'),
  3::bigint,'late delivery for the old start does not suppress the new reminder');
select is((select sent_for_starts_at from public.event_reminders where event_id='b5000000-0000-0000-0000-000000000003'),
  now()+interval '14 minutes','worker records the start it delivered for');
select public.enqueue_event_reminders();
select is((select count(*) from public.notifications where target_id='b5000000-0000-0000-0000-000000000003'),
  3::bigint,'current start is not delivered twice');

select * from finish();
rollback;
