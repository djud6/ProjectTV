alter policy "host insert" on public.events with check (
 host_id=auth.uid() and author_id=auth.uid() and status='pending'
 and (visibility='private' or public.current_app_role() in ('creator','moderator','admin'))
);
alter policy "host update" on public.events
 using (host_id=auth.uid() and status in ('pending','published')) with check (
 host_id=auth.uid() and status='pending'
 and (visibility='private' or public.current_app_role() in ('creator','moderator','admin'))
);
grant update (status) on public.events to authenticated;

create or replace function public.prepare_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare ep record;
begin
 if not exists(select 1 from pg_catalog.pg_timezone_names where name=new.host_time_zone) then
  raise exception 'Invalid time zone' using errcode='22023';
 end if;
 if TG_OP='INSERT' then
  select show_id, episode_order into strict ep from public.episodes where id=new.episode_id;
  new.show_id:=ep.show_id; new.spoiler_episode:=greatest(ep.episode_order-1,0);
  new.spoiler_seconds:=null; new.spoiler_edition_id:=null;
 else
  if new.episode_id is distinct from old.episode_id then
   raise exception 'An event episode cannot change' using errcode='22023';
  end if;
  -- Chat inserts lock the same event row. Even hidden messages pin the mode.
  if new.spoiler_mode is distinct from old.spoiler_mode
  and exists(select 1 from public.chat_messages where event_id=old.id) then
   raise exception 'Spoiler mode cannot change after chat starts' using errcode='22023';
  end if;
 end if;
 return new;
end;
$$;

-- Publication before this migration did not require text screening.
update public.events set status='pending' where status='published';

drop function public.accept_room_position(uuid);
create function public.accept_room_position(p_event uuid,p_episode int,p_seconds int,p_edition uuid) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype;
begin
 select * into e from public.events where id=p_event for update;
 if not public.room_access(p_event) then raise exception 'Room unavailable' using errcode='42501'; end if;
 if (p_episode,p_seconds,p_edition) is distinct from (e.room_episode,e.room_seconds,e.room_edition_id) then
  raise exception 'Room position changed' using errcode='PT409';
 end if;
 update public.room_participants set position_accepted=true,accepted_episode=e.room_episode,accepted_seconds=e.room_seconds,
 accepted_edition_id=e.room_edition_id where event_id=p_event and user_id=auth.uid();
end;
$$;
revoke execute on function public.accept_room_position(uuid,int,int,uuid) from public,anon;
grant execute on function public.accept_room_position(uuid,int,int,uuid) to authenticated;

-- Event text reclassification does not change the whole-episode boundary for rewatch chat.
create or replace function public.prepare_chat_message() returns trigger
language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype; p public.room_participants%rowtype;
begin
 select * into e from public.events where id=new.event_id for update;
 if not public.room_access(new.event_id) or e.chat_paused then
  raise exception 'Chat unavailable' using errcode='42501';
 end if;
 select * into p from public.room_participants where event_id=new.event_id and user_id=auth.uid() for update;
 if p.muted_until>clock_timestamp() then raise exception 'You are muted' using errcode='42501'; end if;
 if not public.room_accepted(e.id,e.room_edition_id,e.room_episode,e.room_seconds) then
  raise exception 'Accept the room position first' using errcode='42501';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
 if exists(select 1 from public.chat_messages where author_id=auth.uid() and created_at>clock_timestamp()-interval '1 second')
 or (select count(*) from public.chat_messages where author_id=auth.uid() and created_at>clock_timestamp()-interval '1 minute')>=20 then
  raise exception 'Slow down' using errcode='23514';
 end if;
 new.author_id:=auth.uid(); new.show_id:=e.show_id; new.status:='published';
 new.body:=btrim(new.body); new.created_at:=clock_timestamp();
 if e.spoiler_mode='rewatch' then
  new.spoiler_episode:=(select episode_order from public.episodes where id=e.episode_id);
  new.spoiler_edition_id:=null; new.spoiler_seconds:=null;
 else
  new.spoiler_edition_id:=e.room_edition_id; new.spoiler_episode:=e.room_episode; new.spoiler_seconds:=e.room_seconds;
 end if;
 return new;
end;
$$;
