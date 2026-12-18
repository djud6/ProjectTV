create table public.follows (
  follower_id uuid references public.profiles on delete cascade,
  followee_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  status text not null check (status in ('pending','accepted')),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_incoming on public.follows(followee_id,status);
alter table public.follows enable row level security;
revoke all on public.follows from public, anon, authenticated;
grant select, delete, insert(follower_id,followee_id), update(status) on public.follows to authenticated;

-- Serialize new follows and block cleanup in either direction.
create function public.start_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.follower_id is distinct from auth.uid() then
    raise insufficient_privilege;
  end if;
  perform pg_advisory_xact_lock(hashtext(least(new.follower_id,new.followee_id)::text),
                               hashtext(greatest(new.follower_id,new.followee_id)::text));
  select case when is_private then 'pending' else 'accepted' end into new.status
    from public.profiles where id = new.followee_id for share;
  if public.is_blocked_between(new.follower_id,new.followee_id) then
    raise insufficient_privilege;
  end if;
  return new;
end;
$$;
create trigger start_follow before insert on public.follows
for each row execute function public.start_follow();

create function public.clear_blocked_follows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(least(new.blocker_id,new.blocked_id)::text),
                               hashtext(greatest(new.blocker_id,new.blocked_id)::text));
  delete from public.follows
    where (follower_id,followee_id) in ((new.blocker_id,new.blocked_id),(new.blocked_id,new.blocker_id));
  return new;
end;
$$;
create trigger clear_blocked_follows after insert on public.blocks
for each row execute function public.clear_blocked_follows();

create policy participants on public.follows for select using (
  auth.uid() in (follower_id,followee_id) and not public.is_blocked_between(follower_id,followee_id)
);
create policy follow on public.follows for insert with check (
  follower_id = auth.uid() and not public.is_suspended(auth.uid())
  and not public.is_blocked_between(follower_id,followee_id)
);
create policy accept_request on public.follows for update
using (followee_id = auth.uid() and status = 'pending')
with check (followee_id = auth.uid() and status = 'accepted'
  and not public.is_suspended(auth.uid()) and not public.is_blocked_between(follower_id,followee_id));
-- Followees may decline requests and remove accepted followers (a private profile must be able to
-- revoke access).
create policy remove_follow on public.follows for delete using (auth.uid() in (follower_id, followee_id));

create function public.is_following(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.follows where follower_id = viewer and followee_id = target
    and auth.uid() in (viewer,target) and status = 'accepted'
    and not public.is_blocked_between(viewer,target));
$$;

-- Keep event RLS and apply progress even for reviewers and hosts outside moderation.
create view public.social_events with (security_invoker = true) as
select id,host_id,title,starts_at from public.events
where visibility = 'public' and status = 'published' and spoiler_mode = 'first_watch'
  and event_status in ('scheduled','live') and starts_at >= now()
  and public.scenelock_visible(show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds)
  and not public.is_blocked_between(auth.uid(),host_id);

create view public.following_events with (security_invoker = true) as
select e.* from public.social_events e join public.follows f on f.followee_id = e.host_id
where f.follower_id = auth.uid() and f.status = 'accepted';
revoke all on public.social_events, public.following_events from public, anon, authenticated;
grant select on public.social_events, public.following_events to authenticated;
