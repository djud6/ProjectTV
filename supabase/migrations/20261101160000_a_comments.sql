-- A3: episode discussions. Follows contract §1. The boundary is computed here, never trusted from
-- the client: it is at least the comment's own position, at least its parent's, and authors can
-- only raise it. New and edited comments are 'pending' until server-side screening publishes them.

create table public.comments (
  id                 uuid primary key default gen_random_uuid(),
  show_id            uuid not null references public.shows (id),
  spoiler_edition_id uuid references public.editions (id),
  spoiler_episode    int  not null check (spoiler_episode >= 0),
  spoiler_seconds    int  check (spoiler_seconds >= 0),
  status             public.content_status not null default 'pending',
  author_id          uuid references public.profiles (id) on delete set null,
  episode_id         uuid not null references public.episodes (id),
  -- "at 23:10" anchor inside the episode, on spoiler_edition_id's timeline.
  scene_seconds      int  check (scene_seconds >= 0),
  parent_id          uuid references public.comments (id) on delete cascade,
  -- null once the author deletes it; the row stays so the thread keeps its shape.
  body               text check (body is null or char_length(body) between 1 and 5000),
  edited_at          timestamptz,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now(),
  check (deleted_at is not null or body is not null)
);

create index comments_episode on public.comments (episode_id, created_at);
create index comments_parent on public.comments (parent_id);
create index comments_author_recent on public.comments (author_id, created_at desc);

-- The later of two boundaries in the same edition context. seconds = null means the whole episode.
create function public.boundary_later(a_ep int, a_sec int, b_ep int, b_sec int, out ep int, out sec int)
language sql immutable set search_path = '' as $$
  select
    greatest(a_ep, b_ep),
    case
      when a_ep > b_ep then a_sec
      when b_ep > a_ep then b_sec
      when a_sec is null or b_sec is null then null
      else greatest(a_sec, b_sec)
    end;
$$;

create function public.prepare_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_show  uuid;
  v_order int;
  v_floor record;
  p       public.comments%rowtype;
  v_p_sec int;
  -- Moderators and the service role (auth.uid() is null) may lower a boundary when reclassifying.
  v_privileged boolean := auth.uid() is null or public.is_moderator();
begin
  select show_id, episode_order into strict v_show, v_order
  from public.episodes where id = new.episode_id;

  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.author_id := auth.uid();
      if (select count(*) from public.comments
          where author_id = auth.uid() and created_at > now() - interval '1 minute') >= 10 then
        raise exception 'comment rate limit exceeded' using errcode = 'P0001', hint = 'rate_limited';
      end if;
    end if;
  else
    if new.episode_id is distinct from old.episode_id
       or new.parent_id is distinct from old.parent_id
       -- author_id may only go to null: that is the profiles FK anonymising a deleted user.
       or (new.author_id is distinct from old.author_id and new.author_id is not null) then
      raise exception 'comment placement is immutable' using errcode = '22023';
    end if;
    -- Otherwise editing would re-pend and re-screen a comment a moderator removed. Appeals go via A5.
    if old.status = 'removed' and not v_privileged and new.body is distinct from old.body then
      raise exception 'removed comments cannot be edited' using errcode = '42501';
    end if;
    if new.deleted_at is not null then
      new.body := null;
    elsif new.body is distinct from old.body then
      new.status := 'pending';
      new.edited_at := now();
    end if;
  end if;

  new.show_id := v_show;
  if new.spoiler_edition_id is not null and not exists (
    select 1 from public.editions where id = new.spoiler_edition_id and show_id = v_show
  ) then
    raise exception 'edition does not belong to this show' using errcode = '22023';
  end if;
  -- Timestamps are only comparable within an edition; without one, gate the whole episode.
  if new.spoiler_edition_id is null then
    new.spoiler_seconds := null;
  end if;

  -- A client-chosen boundary past the comment's own episode is whole-episode: the anchor's
  -- seconds are on the comment's episode's timeline, not the later one's.
  if not v_privileged and new.spoiler_episode > v_order and (
    tg_op = 'INSERT'
    or new.spoiler_episode is distinct from old.spoiler_episode
    or new.spoiler_seconds is distinct from old.spoiler_seconds
  ) then
    new.spoiler_seconds := null;
  end if;

  -- Floor 1: the comment's own position.
  select * into v_floor from public.boundary_later(
    coalesce(new.spoiler_episode, 0), new.spoiler_seconds,
    v_order, case when new.spoiler_edition_id is not null then new.scene_seconds end);
  new.spoiler_episode := v_floor.ep;
  new.spoiler_seconds := v_floor.sec;

  -- Floor 2: replies inherit the parent's boundary.
  if new.parent_id is not null then
    select * into p from public.comments where id = new.parent_id;
    if not found or p.episode_id <> new.episode_id then
      raise exception 'parent comment not found' using errcode = '22023';
    end if;
    -- Don't let a reply probe a comment the author can't see.
    if tg_op = 'INSERT' and auth.uid() is not null and not (
      p.author_id = auth.uid() or public.is_moderator() or (
        p.status = 'published' and p.deleted_at is null
        and public.scenelock_can_view(auth.uid(), p.show_id, p.spoiler_edition_id, p.spoiler_episode, p.spoiler_seconds)
        and not public.is_blocked_between(auth.uid(), p.author_id))
    ) then
      raise exception 'parent comment not found' using errcode = '22023';
    end if;
    v_p_sec := case when p.spoiler_edition_id = new.spoiler_edition_id then p.spoiler_seconds end;
    select * into v_floor from public.boundary_later(new.spoiler_episode, new.spoiler_seconds, p.spoiler_episode, v_p_sec);
    new.spoiler_episode := v_floor.ep;
    new.spoiler_seconds := v_floor.sec;
  end if;

  -- Floor 3: authors can raise a boundary but never lower one.
  if tg_op = 'UPDATE' and not v_privileged then
    v_p_sec := case when old.spoiler_edition_id = new.spoiler_edition_id then old.spoiler_seconds end;
    select * into v_floor from public.boundary_later(new.spoiler_episode, new.spoiler_seconds, old.spoiler_episode, v_p_sec);
    new.spoiler_episode := v_floor.ep;
    new.spoiler_seconds := v_floor.sec;
  end if;

  return new;
end;
$$;

create trigger prepare_comment before insert or update on public.comments
  for each row execute function public.prepare_comment();

alter table public.comments enable row level security;

create policy "scenelock read" on public.comments for select using (
  (status = 'published'
     and public.scenelock_visible(show_id, spoiler_edition_id, spoiler_episode, spoiler_seconds)
     and not public.is_blocked_between(auth.uid(), author_id))
  or author_id = auth.uid()
  or public.is_moderator()
);
create policy "authors insert pending" on public.comments for insert to authenticated
  with check (author_id = auth.uid() and status = 'pending');
create policy "authors edit own" on public.comments for update to authenticated
  using (author_id = auth.uid() and deleted_at is null)
  with check (author_id = auth.uid());

-- status is never client-writable: screening publishes through the service role.
revoke all on public.comments from anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (episode_id, scene_seconds, parent_id, body, spoiler_edition_id, spoiler_episode, spoiler_seconds, author_id)
  on public.comments to authenticated;
grant update (body, spoiler_edition_id, spoiler_episode, spoiler_seconds, deleted_at)
  on public.comments to authenticated;
