-- B content tables are reportable and carry A5's restrictive hide/block/suspension policies.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
select set_eq(
 $$select target_type from public.moderation_targets where target_type in ('chat_message','poll','poll_option','event','room')$$,
 array['chat_message','poll','poll_option','event','room'],
 'B targets are in the moderation registry');
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename=t and policyname='moderation_hides'), t || ' has reporter hide/block policy')
 from unnest(array['chat_messages','polls','poll_options','events']) t;
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename=t and policyname='moderation_suspension'), t || ' rejects suspended inserts')
 from unnest(array['chat_messages','polls','poll_options','events']) t;
select ok(exists(select 1 from pg_policies where schemaname='public' and tablename='events' and policyname='moderation_room_hides'), 'room reports hide the event for the reporter');
select * from finish();
rollback;
