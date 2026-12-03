-- Room lifecycle is B-owned; saved viewer progress is never changed here.
alter table public.events
 add column room_episode int check (room_episode >= 1),
 add column room_seconds int not null default 0 check (room_seconds >= 0),
 add column room_edition_id uuid references public.editions(id),
 add column chat_paused boolean not null default false;
update public.events set room_episode=spoiler_episode;
alter table public.events alter column room_episode set not null;
create function public.initialize_room() returns trigger
language plpgsql set search_path='' as $$
begin new.room_episode:=new.spoiler_episode; return new; end;
$$;
-- PostgreSQL orders same-kind triggers alphabetically: run after prepare_event pins the episode.
create trigger z_initialize_room before insert on public.events for each row execute function public.initialize_room();
grant select(room_episode,room_seconds,room_edition_id,chat_paused) on public.events to authenticated;
-- Lifecycle changes must use the audited room RPC, including closing a room.
revoke update(event_status) on public.events from authenticated;

create table public.room_participants (
 event_id uuid not null references public.events(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 role text not null default 'guest' check(role in ('host','cohost','guest')),
 joined_at timestamptz not null default now(), left_at timestamptz,
 muted_until timestamptz, banned boolean not null default false,
 removed boolean not null default false,
 accepted_episode int not null check(accepted_episode >= 1),
 accepted_seconds int not null check(accepted_seconds >= 0),
 accepted_edition_id uuid references public.editions(id),
 primary key(event_id,user_id)
);
create table public.chat_messages (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 show_id uuid not null references public.shows(id),
 spoiler_edition_id uuid references public.editions(id),
 spoiler_episode int not null check(spoiler_episode >= 0),
 spoiler_seconds int check(spoiler_seconds >= 0),
 status public.content_status not null default 'pending',
 author_id uuid references public.profiles(id) on delete set null,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp()
);
create index chat_history on public.chat_messages(event_id,created_at desc,id);
create index chat_rate on public.chat_messages(author_id,created_at desc);
alter table public.room_participants enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.room_participants,public.chat_messages from anon,authenticated;
grant select on public.room_participants,public.chat_messages to authenticated;
grant insert(event_id,body) on public.chat_messages to authenticated;

-- Definer helpers avoid recursive participant RLS. All checks are bound to auth.uid().
create function public.room_access(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.events e join public.room_participants p on p.event_id=e.id
  where e.id=p_event and p.user_id=auth.uid() and p.left_at is null
   and not p.banned and not p.removed and e.status='published'
   and e.event_status='live'
   and (e.visibility='public' or e.host_id=auth.uid() or public.event_member(e.id))
   and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
   and not public.is_blocked_between(auth.uid(),e.host_id)
 );
$$;
create function public.room_accepted(p_event uuid,p_edition uuid,p_episode int,p_seconds int)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.room_participants p where p.event_id=p_event
  and p.user_id=auth.uid() and (
   p_episode < p.accepted_episode or (p_episode=p.accepted_episode
   and p_seconds is not null and p_edition is not distinct from p.accepted_edition_id
   and p_seconds<=p.accepted_seconds)
   or (p_seconds is null and p_episode<=p.accepted_episode)
  ));
$$;
create policy "own membership" on public.room_participants for select to authenticated
 using(user_id=auth.uid());
create policy "scenelock read" on public.chat_messages for select to authenticated using (
 public.room_access(event_id)
 and not public.is_blocked_between(auth.uid(),author_id)
 and public.room_accepted(event_id,spoiler_edition_id,spoiler_episode,spoiler_seconds)
 and ((status='published' and public.scenelock_visible(show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds))
  or (author_id=auth.uid() and status='pending') or public.is_moderator())
);
create policy "member send" on public.chat_messages for insert to authenticated
 with check(author_id=auth.uid() and status='published' and public.room_access(event_id));

create function public.join_room(p_event uuid) returns void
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
 insert into public.room_participants(event_id,user_id,role,accepted_episode,accepted_seconds,accepted_edition_id)
 values(p_event,auth.uid(),case when e.host_id=auth.uid() then 'host' else 'guest' end,e.room_episode,e.room_seconds,e.room_edition_id)
 on conflict(event_id,user_id) do update set left_at=null,joined_at=now(),
 accepted_episode=e.room_episode,accepted_seconds=e.room_seconds,accepted_edition_id=e.room_edition_id;
end;
$$;
create function public.leave_room(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.events where id=p_event for update;
 update public.room_participants set left_at=now() where event_id=p_event and user_id=auth.uid();
end;
$$;
create function public.accept_room_position(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype;
begin
 select * into e from public.events where id=p_event for update;
 if not public.room_access(p_event) then raise exception 'Room unavailable' using errcode='42501'; end if;
 update public.room_participants set accepted_episode=e.room_episode,accepted_seconds=e.room_seconds,
 accepted_edition_id=e.room_edition_id where event_id=p_event and user_id=auth.uid();
end;
$$;

create function public.prepare_chat_message() returns trigger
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
  new.spoiler_edition_id:=e.spoiler_edition_id; new.spoiler_episode:=e.spoiler_episode; new.spoiler_seconds:=e.spoiler_seconds;
 else
  new.spoiler_edition_id:=e.room_edition_id; new.spoiler_episode:=e.room_episode; new.spoiler_seconds:=e.room_seconds;
 end if;
 return new;
end;
$$;
create trigger prepare_chat_message before insert on public.chat_messages
 for each row execute function public.prepare_chat_message();

create function public.room_host_action(p_event uuid,p_action text,p_user uuid default null,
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
revoke all on function public.room_access(uuid),public.room_accepted(uuid,uuid,int,int),
 public.join_room(uuid),public.leave_room(uuid),public.accept_room_position(uuid),
 public.room_host_action(uuid,text,uuid,int,uuid,int),public.prepare_chat_message(),public.initialize_room() from public;
grant execute on function public.room_access(uuid),public.room_accepted(uuid,uuid,int,int),
 public.join_room(uuid),public.leave_room(uuid),public.accept_room_position(uuid),
 public.room_host_action(uuid,text,uuid,int,uuid,int) to authenticated;
alter publication supabase_realtime add table public.chat_messages;

create function public.room_presence_ids(p_event uuid) returns table(user_id uuid)
language sql stable security definer set search_path='' as $$
 select p.user_id from public.room_participants p where p.event_id=p_event
 and public.room_access(p_event) and p.left_at is null and not p.banned and not p.removed
 and not public.is_blocked_between(auth.uid(),p.user_id);
$$;
revoke all on function public.room_presence_ids(uuid) from public;
grant execute on function public.room_presence_ids(uuid) to authenticated;
-- Presence authorization uses an opaque event id, with no body/title payloads.
create function public.room_presence_access(p_topic text) returns boolean
language plpgsql stable security definer set search_path='' as $$
begin
 if p_topic !~ '^room:[0-9a-f-]{36}$' then return false; end if;
 return public.room_access(substring(p_topic from 6)::uuid);
exception when invalid_text_representation then return false;
end;
$$;
revoke all on function public.room_presence_access(text) from public;
grant execute on function public.room_presence_access(text) to authenticated;
create policy "room presence read" on realtime.messages for select to authenticated
 using(extension='presence' and public.room_presence_access(realtime.topic()));
create policy "room presence write" on realtime.messages for insert to authenticated
 with check(extension='presence' and public.room_presence_access(realtime.topic()));
