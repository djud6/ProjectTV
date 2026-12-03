create table public.polls (
 id uuid primary key default gen_random_uuid(),
 episode_id uuid references public.episodes(id),
 event_id uuid references public.events(id) on delete cascade,
 show_id uuid not null references public.shows(id),
 spoiler_edition_id uuid references public.editions(id),
 spoiler_episode int not null check(spoiler_episode>=0),
 spoiler_seconds int check(spoiler_seconds>=0),
 status public.content_status not null default 'pending',
 author_id uuid references public.profiles(id) on delete set null,
 title text not null check(char_length(btrim(title)) between 1 and 200),
 closed_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 check ((episode_id is null) <> (event_id is null))
);
create table public.poll_options (
 id uuid primary key default gen_random_uuid(),
 poll_id uuid not null references public.polls(id) on delete cascade,
 show_id uuid not null references public.shows(id),
 spoiler_edition_id uuid references public.editions(id),
 spoiler_episode int not null check(spoiler_episode>=0),
 spoiler_seconds int check(spoiler_seconds>=0),
 status public.content_status not null default 'pending',
 author_id uuid references public.profiles(id) on delete set null,
 label text not null check(char_length(btrim(label)) between 1 and 100),
 position int not null,
 unique(poll_id,id), unique(poll_id,position)
);
create table public.poll_votes (
 poll_id uuid not null references public.polls(id) on delete cascade,
 option_id uuid not null,
 user_id uuid not null references public.profiles(id) on delete cascade,
 show_id uuid not null references public.shows(id),
 voter_edition_id uuid references public.editions(id),
 voter_episode int not null check(voter_episode>=0),
 voter_seconds int check(voter_seconds>=0),
 created_at timestamptz not null default clock_timestamp(),
 primary key(poll_id,user_id),
 foreign key(poll_id,option_id) references public.poll_options(poll_id,id) on delete cascade
);
create index polls_episode on public.polls(episode_id,created_at);
create index polls_event on public.polls(event_id,created_at);
create index polls_rate on public.polls(author_id,created_at);
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;
revoke all on public.polls,public.poll_options,public.poll_votes from anon,authenticated;
grant select on public.polls,public.poll_options to authenticated;

create function public.poll_scope_access(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select p_event is null or exists(select 1 from public.events e where e.id=p_event
 and e.status='published'
 and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
 and not public.is_blocked_between(auth.uid(),e.host_id)
 and (e.visibility='public' or e.host_id=auth.uid() or public.event_member(e.id))
 and not exists(select 1 from public.room_participants r where r.event_id=e.id and r.user_id=auth.uid() and (r.banned or r.removed)));
$$;
create function public.poll_readable(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.polls p where p.id=p_id
 and p.status='published' and public.scenelock_visible(p.show_id,p.spoiler_edition_id,p.spoiler_episode,p.spoiler_seconds)
 and not public.is_blocked_between(auth.uid(),p.author_id) and public.poll_scope_access(p.event_id));
$$;
create policy "scenelock read" on public.polls for select to authenticated using (
 public.poll_scope_access(event_id) and not public.is_blocked_between(auth.uid(),author_id)
 and ((status='published' and public.scenelock_visible(show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds))
 or (author_id=auth.uid() and status='pending') or public.is_moderator())
);
create policy "scenelock read" on public.poll_options for select to authenticated using (
 public.poll_readable(poll_id) and not public.is_blocked_between(auth.uid(),author_id)
 and ((status='published' and public.scenelock_visible(show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds))
 or (author_id=auth.uid() and status='pending') or public.is_moderator())
);
-- Whole-episode option boundaries are deliberately conservative until A4 integration.
create function public.prepare_poll_option() returns trigger
language plpgsql set search_path='' as $$
declare p public.polls%rowtype;
begin
 select * into strict p from public.polls where id=new.poll_id;
 new.show_id:=p.show_id; new.author_id:=p.author_id;
 if new.spoiler_episode<p.spoiler_episode then
  raise exception 'Option boundary precedes poll' using errcode='23514';
 end if;
 new.spoiler_edition_id:=null; new.spoiler_seconds:=null;
 return new;
end;
$$;
create trigger prepare_poll_option before insert or update on public.poll_options
 for each row execute function public.prepare_poll_option();
-- TODO: replace with A's screenComment once merged. Only exact generic text passes.
create function public.poll_text_status(p_text text) returns public.content_status
language sql immutable set search_path='' as $$
 select case when p_text in ('Who is your favourite?','What do you think?','Did you enjoy this episode?',
 'Yes','No','Maybe','Loved it','Liked it','Unsure') then 'published'::public.content_status
 else 'quarantined'::public.content_status end;
$$;
create function public.create_poll(p_episode uuid,p_event uuid,p_title text,p_options jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare ep record; ev public.events%rowtype; k uuid; item jsonb; n int:=0; boundary int;
begin
 if auth.uid() is null or ((p_episode is null)=(p_event is null)) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('poll:'||auth.uid()::text,0));
 if (select count(*) from public.polls where author_id=auth.uid() and created_at>clock_timestamp()-interval '1 hour')>=5 then
  raise exception 'Poll creation limit reached' using errcode='23514';
 end if;
 if p_event is not null then
  select * into ev from public.events where id=p_event for update;
  if not found or ev.host_id<>auth.uid() or ev.event_status not in ('scheduled','live') or not public.poll_scope_access(p_event) then
   raise exception 'Unavailable' using errcode='42501';
  end if;
  select show_id,episode_order into strict ep from public.episodes where id=ev.episode_id;
 else
  select show_id,episode_order into ep from public.episodes where id=p_episode;
  if not found then raise exception 'Unavailable' using errcode='42501'; end if;
 end if;
 if not public.scenelock_visible(ep.show_id,null,ep.episode_order,null) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 if p_options is null or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options) not between 2 and 6 then
  raise exception 'Use 2 to 6 options' using errcode='23514';
 end if;
 insert into public.polls(episode_id,event_id,show_id,spoiler_episode,author_id,title,status)
 values(p_episode,p_event,ep.show_id,ep.episode_order,auth.uid(),btrim(p_title),public.poll_text_status(btrim(p_title))) returning id into k;
 for item in select value from jsonb_array_elements(p_options) loop
  boundary:=(item->>'episode')::int;
  if boundary is null or boundary<ep.episode_order then raise exception 'Invalid option boundary' using errcode='23514'; end if;
  insert into public.poll_options(poll_id,show_id,spoiler_episode,author_id,label,position,status)
  values(k,ep.show_id,boundary,auth.uid(),btrim(item->>'label'),n,public.poll_text_status(btrim(item->>'label')));
  n:=n+1;
 end loop;
 return k;
end;
$$;
create function public.vote_poll(p_poll uuid,p_option uuid) returns void
language plpgsql security definer set search_path='' as $$
declare p public.polls%rowtype; o public.poll_options%rowtype; v public.viewer_progress%rowtype;
begin
 select * into p from public.polls where id=p_poll for update;
 if not found or p.closed_at is not null or not public.poll_readable(p_poll) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 select * into o from public.poll_options where poll_id=p_poll and id=p_option;
 if not found or o.status<>'published' or public.is_blocked_between(auth.uid(),o.author_id)
 or not public.scenelock_visible(o.show_id,o.spoiler_edition_id,o.spoiler_episode,o.spoiler_seconds) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 select * into v from public.viewer_progress where user_id=auth.uid() and show_id=p.show_id for share;
 insert into public.poll_votes(poll_id,option_id,user_id,show_id,voter_edition_id,voter_episode,voter_seconds)
 values(p_poll,p_option,auth.uid(),p.show_id,v.edition_id,coalesce(v.episode_order,0),
 case when v.episode_completed then null else coalesce(v.position_seconds,0) end);
end;
$$;
create function public.poll_results(poll_id uuid) returns table(option_id uuid,votes bigint)
language sql stable security definer set search_path='' as $$
 select o.id,count(v.user_id) from public.poll_options o
 left join public.poll_votes v on v.poll_id=o.poll_id and v.option_id=o.id
 and public.scenelock_can_view(auth.uid(),v.show_id,v.voter_edition_id,v.voter_episode,v.voter_seconds)
 and not public.is_blocked_between(auth.uid(),v.user_id)
 where o.poll_id=$1 and public.poll_readable($1) and o.status='published'
 and not public.is_blocked_between(auth.uid(),o.author_id)
 and public.scenelock_visible(o.show_id,o.spoiler_edition_id,o.spoiler_episode,o.spoiler_seconds)
 group by o.id;
$$;
create function public.close_poll(p_poll uuid) returns void
language plpgsql security definer set search_path='' as $$
declare p public.polls%rowtype;
begin
 select * into p from public.polls where id=p_poll for update;
 if auth.uid() is null or not found or not (coalesce(p.author_id=auth.uid(),false) or public.is_moderator()
 or exists(select 1 from public.events e where e.id=p.event_id and e.host_id=auth.uid())) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 update public.polls set closed_at=coalesce(closed_at,clock_timestamp()) where id=p_poll;
 insert into public.audit_events(actor_id,action,target_type,target_id) values(auth.uid(),'poll.close','poll',p_poll::text);
end;
$$;
revoke all on function public.poll_scope_access(uuid),public.poll_readable(uuid),public.poll_text_status(text),
 public.create_poll(uuid,uuid,text,jsonb),public.vote_poll(uuid,uuid),public.poll_results(uuid),public.close_poll(uuid) from public,anon;
grant execute on function public.poll_scope_access(uuid),public.poll_readable(uuid),
 public.create_poll(uuid,uuid,text,jsonb),public.vote_poll(uuid,uuid),public.poll_results(uuid),public.close_poll(uuid) to authenticated;


-- Reclassification may raise a poll boundary only after its options have been raised.
create function public.validate_poll_boundary() returns trigger
language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.poll_options o where o.poll_id=new.id
  and (o.show_id<>new.show_id or o.spoiler_episode<new.spoiler_episode)) then
  raise exception 'Poll boundary exceeds option boundary' using errcode='23514';
 end if;
 return new;
end;
$$;
create trigger validate_poll_boundary before update of show_id,spoiler_episode on public.polls
 for each row execute function public.validate_poll_boundary();
