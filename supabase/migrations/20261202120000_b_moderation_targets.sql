-- Register B's content tables with A5 moderation (contract 5). Without a registry row, reports on
-- these targets fail the reports.target_type foreign key, and reporter hides, two-way blocks and
-- suspensions are not enforced on them.
select public.register_moderation_target('chat_message','chat_messages');
select public.register_moderation_target('poll','polls');
select public.register_moderation_target('poll_option','poll_options');
select public.register_moderation_target('event','events');

-- 'room' reports also target events rows. register_moderation_target would recreate the same policy
-- names on events, so add the registry row and the room hide policy by hand.
insert into public.moderation_targets(target_type,table_name,author_column,has_boundary)
values('room','events','author_id',true)
on conflict(target_type) do update set table_name=excluded.table_name,author_column=excluded.author_column,has_boundary=true;
create policy moderation_room_hides on public.events as restrictive for select
using (public.is_moderator() or not public.hidden_for_viewer('room',id));
