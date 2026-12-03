-- Founder decision: explicit room-only progress; saved progress is never written.
create or replace function public.prepare_event() returns trigger
language plpgsql set search_path = '' as $$
declare ep record;
begin
 -- Explicit columns: episodes.title is not granted to API roles (a_episode_title_gate).
 select show_id, episode_order into strict ep from public.episodes where id=new.episode_id;
 if not exists(select 1 from pg_catalog.pg_timezone_names where name=new.host_time_zone) then
  raise exception 'Invalid time zone' using errcode='22023';
 end if;
 if TG_OP='UPDATE' and new.episode_id is distinct from old.episode_id then
  raise exception 'An event episode cannot change' using errcode='22023';
 end if;
 if TG_OP in ('INSERT','UPDATE') then
  new.show_id:=ep.show_id; new.spoiler_episode:=greatest(ep.episode_order-1,0);
  new.spoiler_seconds:=null; new.spoiler_edition_id:=null;
 end if;
 return new;
end;
$$;
create or replace function public.initialize_room() returns trigger
language plpgsql set search_path='' as $$
begin new.room_episode:=(select episode_order from public.episodes where id=new.episode_id); return new; end;
$$;
update public.events e set spoiler_episode=greatest(ep.episode_order-1,0),
 spoiler_seconds=null,spoiler_edition_id=null,
 room_episode=ep.episode_order,
 room_seconds=case when e.room_episode=ep.episode_order then e.room_seconds else 0 end
from public.episodes ep where ep.id=e.episode_id;
alter table public.room_participants add column position_accepted boolean not null default false;
-- Existing sessions must explicitly opt in under the new model too.
create or replace function public.join_room(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype; p public.room_participants%rowtype;
begin
 select * into e from public.events where id=p_event for update;
 if auth.uid() is null or not found or e.status<>'published'
 or e.event_status not in ('scheduled','live')
 or not public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
 or public.is_blocked_between(auth.uid(),e.host_id)
 or (e.visibility='private' and e.host_id<>auth.uid() and not public.event_member(e.id)) then
  raise exception 'Room unavailable' using errcode='42501';
 end if;
 select * into p from public.room_participants where event_id=p_event and user_id=auth.uid();
 if p.banned or p.removed then raise exception 'Room unavailable' using errcode='42501'; end if;
 if e.event_status='scheduled' and e.host_id<>auth.uid() then
  raise exception 'Room has not started' using errcode='42501';
 end if;
 if e.capacity is not null and (p.user_id is null or p.left_at is not null)
 and (select count(*) from public.room_participants where event_id=p_event and left_at is null and not banned and not removed)>=e.capacity then
  raise exception 'Room is full' using errcode='23514';
 end if;
 if e.event_status='scheduled' then
  update public.events set event_status='live' where id=p_event;
  insert into public.audit_events(actor_id,action,target_type,target_id) values(auth.uid(),'room.start','room',p_event::text);
 end if;
 insert into public.room_participants(event_id,user_id,role,accepted_episode,accepted_seconds,accepted_edition_id,position_accepted)
 values(p_event,auth.uid(),case when e.host_id=auth.uid() then 'host' else 'guest' end,e.room_episode,e.room_seconds,e.room_edition_id,false)
 on conflict(event_id,user_id) do update set left_at=null,joined_at=now(),
 accepted_episode=e.room_episode,accepted_seconds=e.room_seconds,accepted_edition_id=e.room_edition_id,position_accepted=false;
end;
$$;

create or replace function public.accept_room_position(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype;
begin
 select * into e from public.events where id=p_event for update;
 if not public.room_access(p_event) then raise exception 'Room unavailable' using errcode='42501'; end if;
 update public.room_participants set position_accepted=true,accepted_episode=e.room_episode,accepted_seconds=e.room_seconds,
 accepted_edition_id=e.room_edition_id where event_id=p_event and user_id=auth.uid();
end;
$$;

create or replace function public.room_accepted(p_event uuid,p_edition uuid,p_episode int,p_seconds int)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.room_participants p where p.event_id=p_event
  and p.user_id=auth.uid() and p.position_accepted and (
   p_episode < p.accepted_episode or (p_episode=p.accepted_episode
   and p_seconds is not null and p_edition is not distinct from p.accepted_edition_id
   and p_seconds<=p.accepted_seconds)
   or (p_seconds is null and p_episode<=p.accepted_episode)
  ));
$$;

create or replace function public.room_host_action(p_event uuid,p_action text,p_user uuid default null,
 p_seconds int default null,p_edition uuid default null,p_episode int default null)
returns void language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype;
begin
 select * into e from public.events where id=p_event for update;
 if auth.uid() is null or not found or e.host_id<>auth.uid() or e.status<>'published'
 or e.event_status not in ('scheduled','live') then
  raise exception 'Host only' using errcode='42501';
 end if;
 if p_action in ('mute','remove','ban') then
  if p_user is null or p_user=e.host_id then raise exception 'Invalid participant' using errcode='22023'; end if;
  update public.room_participants set
   muted_until=case when p_action='mute' then clock_timestamp()+interval '5 minutes' else muted_until end,
   removed=removed or p_action='remove',banned=banned or p_action='ban',
   left_at=case when p_action in ('remove','ban') then now() else left_at end
  where event_id=p_event and user_id=p_user;
  if not found then raise exception 'Invalid participant' using errcode='22023'; end if;
 elsif p_action in ('pause','resume') then
  update public.events set chat_paused=(p_action='pause') where id=p_event;
 elsif p_action in ('close','cancel') then
  update public.events set event_status=case when p_action='close' then 'ended' else 'cancelled' end where id=p_event;
 elsif p_action='position' then
  if p_seconds is null or p_seconds<0 or p_episode is null
  or p_episode<>(select episode_order from public.episodes where id=e.episode_id)
  or p_episode<e.room_episode or (p_episode=e.room_episode and p_seconds<e.room_seconds)
  or (e.room_edition_id is not null and p_edition is distinct from e.room_edition_id)
  or not exists(select 1 from public.episodes where show_id=e.show_id and episode_order=p_episode)
  or (p_edition is not null and not exists(select 1 from public.editions where id=p_edition and show_id=e.show_id)) then
   raise exception 'Invalid position' using errcode='22023';
  end if;
  update public.events set room_episode=p_episode,room_seconds=p_seconds,room_edition_id=p_edition where id=p_event;
 else raise exception 'Invalid action' using errcode='22023';
 end if;
 insert into public.audit_events(actor_id,action,target_type,target_id,details)
 values(auth.uid(),'room.'||p_action,'room',p_event::text,
  jsonb_build_object('user_id',p_user,'episode',p_episode,'seconds',p_seconds,'edition_id',p_edition));
end;
$$;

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
  new.spoiler_edition_id:=e.spoiler_edition_id; new.spoiler_episode:=(select episode_order from public.episodes where id=e.episode_id); new.spoiler_seconds:=e.spoiler_seconds;
 else
  new.spoiler_edition_id:=e.room_edition_id; new.spoiler_episode:=e.room_episode; new.spoiler_seconds:=e.room_seconds;
 end if;
 return new;
end;
$$;

drop policy "scenelock read" on public.chat_messages;
create policy "scenelock read" on public.chat_messages for select to authenticated using (
 public.room_access(event_id)
 and not public.is_blocked_between(auth.uid(),author_id)
 and public.room_accepted(event_id,spoiler_edition_id,spoiler_episode,spoiler_seconds)
 and (status='published' or (author_id=auth.uid() and status='pending') or public.is_moderator())
 and exists(select 1 from public.events e where e.id=event_id and (
  e.spoiler_mode='first_watch'
  or public.scenelock_visible(chat_messages.show_id,chat_messages.spoiler_edition_id,
   chat_messages.spoiler_episode,chat_messages.spoiler_seconds)
 ))
);
