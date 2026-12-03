-- A reporter's hide reaches every event path, including security-definer ones that bypass RLS.
-- Requires the fixed seed fixtures in docs/architecture.md.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.events(id,host_id,author_id,episode_id,title,description,starts_at,host_time_zone,visibility,status,invite_token) values
 ('b7000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000001','Hidden public','Public text',now()+interval '1 day','UTC','public','published','b7100000-0000-0000-0000-000000000001'),
 ('b7000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000001','Hidden private','Private text',now()+interval '1 day','UTC','private','published','b7100000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select public.rsvp_event('b7000000-0000-0000-0000-000000000002','b7100000-0000-0000-0000-000000000002');
insert into public.reports(target_type,target_id,kind) values
 ('event','b7000000-0000-0000-0000-000000000001','spoiler'),
 ('room','b7000000-0000-0000-0000-000000000002','spoiler');

select is((select count(*) from public.events where id in ('b7000000-0000-0000-0000-000000000001','b7000000-0000-0000-0000-000000000002')),0::bigint,'reported events hidden from table reads');
select is((select count(*) from public.event_by_invite('b7100000-0000-0000-0000-000000000002')),0::bigint,'room report hides the event behind its invite');
select is((select count(*) from public.event_by_invite('b7100000-0000-0000-0000-000000000001')),0::bigint,'event report hides the event behind its invite');
select throws_ok($$select public.join_room('b7000000-0000-0000-0000-000000000001')$$,'42501','Room unavailable','reporter cannot join a hidden room');

select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select is((select count(*) from public.event_by_invite('b7100000-0000-0000-0000-000000000001')),1::bigint,'other viewers still reach the event');

select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
select is(public.moderation_preview('event','b7000000-0000-0000-0000-000000000001')->>'body',E'Hidden public\n\nPublic text','moderator preview shows event text');
select is(public.moderation_preview('room','b7000000-0000-0000-0000-000000000002')->>'body',E'Hidden private\n\nPrivate text','moderator preview shows room text');

select * from finish();
rollback;
