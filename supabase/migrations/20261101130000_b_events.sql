-- B1: moderation status and event lifecycle are deliberately separate.
create table public.events (
 id uuid primary key default gen_random_uuid(),
 show_id uuid not null references public.shows(id),
 spoiler_edition_id uuid references public.editions(id),
 spoiler_episode int not null check (spoiler_episode >= 0),
 spoiler_seconds int check (spoiler_seconds >= 0),
 status public.content_status not null default 'pending',
 author_id uuid references public.profiles(id) on delete set null,
 host_id uuid not null references public.profiles(id),
 episode_id uuid not null references public.episodes(id),
 title text not null check (char_length(trim(title)) between 1 and 120),
 description text not null default '' check (char_length(description) <= 3000),
 starts_at timestamptz not null,
 host_time_zone text not null,
 visibility text not null check (visibility in ('public','private')),
 capacity int check (capacity between 1 and 10000),
 spoiler_mode text not null default 'first_watch' check (spoiler_mode in ('first_watch','rewatch')),
 invite_token uuid not null unique default gen_random_uuid(),
 event_status text not null default 'scheduled' check (event_status in ('scheduled','live','ended','cancelled')),
 created_at timestamptz not null default now()
);
create index events_upcoming on public.events(starts_at) where visibility = 'public';
create table public.rsvps (
 event_id uuid not null references public.events(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(event_id,user_id)
);
alter table public.events enable row level security;
alter table public.rsvps enable row level security;

create function public.event_member(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.rsvps where event_id=p_event and user_id=auth.uid());
$$;
revoke all on function public.event_member(uuid) from public;
grant execute on function public.event_member(uuid) to authenticated;
create policy "scenelock read" on public.events for select to authenticated using (
 (status = 'published'
  and public.scenelock_visible(show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds)
  and not public.is_blocked_between(auth.uid(),author_id)
  and (visibility='public' or public.event_member(id)))
 or author_id=auth.uid() or public.is_moderator()
);
create policy "host insert" on public.events for insert to authenticated with check (
 host_id=auth.uid() and author_id=auth.uid() and status='published'
 and (visibility='private' or public.current_app_role() in ('creator','moderator','admin'))
);
create policy "host update" on public.events for update to authenticated
 using (host_id=auth.uid()) with check (
 host_id=auth.uid() and (visibility='private' or public.current_app_role() in ('creator','moderator','admin'))
);
create policy "own RSVP" on public.rsvps for select to authenticated using (
 user_id=auth.uid() and exists(select 1 from public.events where id=event_id)
);
create policy "remove own RSVP" on public.rsvps for delete to authenticated using (user_id=auth.uid());

-- Pin the provisional boundary in the database too, including direct REST writes.
create function public.prepare_event() returns trigger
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
 if TG_OP='INSERT' then
  new.show_id:=ep.show_id; new.spoiler_episode:=ep.episode_order;
  new.spoiler_seconds:=null; new.spoiler_edition_id:=null;
 end if;
 return new;
end;
$$;
create trigger prepare_event before insert or update on public.events
 for each row execute function public.prepare_event();

-- Tokens cannot be enumerated from public/member SELECTs.
revoke all on public.events from anon, authenticated;
grant select (id,show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds,status,author_id,
 host_id,episode_id,title,description,starts_at,host_time_zone,visibility,capacity,spoiler_mode,event_status,created_at)
 on public.events to authenticated;
grant insert (host_id,author_id,episode_id,title,description,starts_at,host_time_zone,visibility,capacity,spoiler_mode,status)
 on public.events to authenticated;
grant update (title,description,starts_at,host_time_zone,visibility,capacity,spoiler_mode,event_status)
 on public.events to authenticated;
revoke all on public.rsvps from anon, authenticated;
grant select,delete on public.rsvps to authenticated;

create function public.event_by_invite(p_token uuid) returns setof public.events
language sql stable security definer set search_path = '' as $$
 select e.* from public.events e where e.invite_token=p_token and auth.uid() is not null
 and e.status='published'
 and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
 and not public.is_blocked_between(auth.uid(),e.host_id);
$$;
create function public.host_event_token(p_event uuid) returns uuid
language sql stable security definer set search_path = '' as $$
 select invite_token from public.events where id=p_event and host_id=auth.uid();
$$;
create function public.rsvp_event(p_event uuid, p_token uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events%rowtype;
begin
 if auth.uid() is null then raise exception 'Unavailable' using errcode='42501'; end if;
 select * into e from public.events where id=p_event for update;
 if not found or e.status<>'published' or e.event_status not in ('scheduled','live')
 or not public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
 or public.is_blocked_between(auth.uid(),e.host_id)
 or (e.visibility='private' and e.host_id<>auth.uid()
     and not public.event_member(e.id) and e.invite_token is distinct from p_token) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 if exists(select 1 from public.rsvps where event_id=e.id and user_id=auth.uid()) then return; end if;
 if e.capacity is not null and (select count(*) from public.rsvps where event_id=e.id)>=e.capacity then
  raise exception 'Event is full' using errcode='23514';
 end if;
 insert into public.rsvps(event_id,user_id) values(e.id,auth.uid());
end;
$$;
revoke all on function public.event_by_invite(uuid), public.host_event_token(uuid), public.rsvp_event(uuid,uuid) from public;
grant execute on function public.event_by_invite(uuid), public.host_event_token(uuid), public.rsvp_event(uuid,uuid) to authenticated;
