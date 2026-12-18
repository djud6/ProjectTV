create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('reply','mention','moderation_outcome','event_reminder')),
  target_id uuid not null,
  actor_id uuid references public.profiles on delete set null,
  show_id uuid not null references public.shows,
  spoiler_edition_id uuid references public.editions,
  spoiler_episode int not null check (spoiler_episode >= 0),
  spoiler_seconds int check (spoiler_seconds >= 0),
  status public.content_status not null default 'published',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_inbox on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select, update(read_at) on public.notifications to authenticated;
grant insert on public.notifications to service_role;

-- Target RLS handles private membership and reporter hides. Explicitly exclude
-- author/moderator exceptions and check both the original and current boundaries.
create policy inbox on public.notifications for select to authenticated using (
  user_id = auth.uid() and status = 'published'
  and public.scenelock_visible(show_id, spoiler_edition_id, spoiler_episode, spoiler_seconds)
  and not public.is_blocked_between(auth.uid(), actor_id)
  and case when kind = 'event_reminder' then exists (
    select 1 from public.events e where e.id = notifications.target_id
      and e.status = 'published' and e.event_status <> 'cancelled'
      and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
      and not public.is_blocked_between(auth.uid(),e.host_id)
      and not public.event_hidden_for_viewer(e.id)
  ) else exists (
    select 1 from public.comments c where c.id = notifications.target_id
      and c.status = 'published'
      and public.scenelock_visible(c.show_id,c.spoiler_edition_id,c.spoiler_episode,c.spoiler_seconds)
      and not public.is_blocked_between(auth.uid(),c.author_id)
      and not public.hidden_for_viewer('comment',c.id)
  ) end
);
create policy read_receipt on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.event_reminders (
  user_id uuid not null default auth.uid(),
  event_id uuid not null,
  minutes_before int not null default 15 check (minutes_before between 1 and 1440),
  sent_at timestamptz,
  primary key (user_id,event_id),
  foreign key (event_id,user_id) references public.rsvps(event_id,user_id) on delete cascade
);
alter table public.event_reminders enable row level security;
revoke all on public.event_reminders from public, anon, authenticated;
grant select, insert(user_id,event_id,minutes_before), delete on public.event_reminders to authenticated;
create policy reminder_read on public.event_reminders for select to authenticated using (
  user_id = auth.uid() and exists (
    select 1 from public.events e where e.id = event_id and e.status = 'published'
    and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
  )
);
create policy reminder_add on public.event_reminders for insert to authenticated with check (
  user_id = auth.uid() and not public.is_suspended(auth.uid()) and exists (
    select 1 from public.events e where e.id = event_id and e.status = 'published'
    and e.event_status = 'scheduled' and e.starts_at > now()
    and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
  )
);
create policy reminder_remove on public.event_reminders for delete to authenticated using (user_id = auth.uid());

-- Service writes bypass RLS. Recheck the actual target even if a caller has
-- stale boundary data. A skipped row is absent from INSERT ... RETURNING.
create function public.guard_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.scenelock_can_view(new.user_id,new.show_id,new.spoiler_edition_id,new.spoiler_episode,new.spoiler_seconds)
     or public.is_blocked_between(new.user_id,new.actor_id)
     or public.is_suspended(new.actor_id) then return null; end if;

  if new.kind = 'event_reminder' then
    if not exists (
      select 1 from public.events e join public.rsvps r on r.event_id = e.id
      where e.id = new.target_id and r.user_id = new.user_id and e.show_id = new.show_id
        and e.status = 'published' and e.event_status = 'scheduled'
        and not public.is_blocked_between(new.user_id,e.host_id)
        and not public.is_suspended(e.host_id)
        and public.scenelock_can_view(new.user_id,e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
        and not exists (select 1 from public.report_hides h where h.viewer_id = new.user_id
          and h.target_id = e.id and h.target_type in ('event','room'))
    ) then return null; end if;
  elsif not exists (
    select 1 from public.comments c where c.id = new.target_id and c.show_id = new.show_id
      and c.status = 'published' and not public.is_blocked_between(new.user_id,c.author_id)
      and not public.is_suspended(c.author_id)
      and public.scenelock_can_view(new.user_id,c.show_id,c.spoiler_edition_id,c.spoiler_episode,c.spoiler_seconds)
      and not exists (select 1 from public.report_hides h where h.viewer_id = new.user_id
        and h.target_id = c.id and h.target_type = 'comment')
  ) then return null; end if;
  return new;
end;
$$;
revoke all on function public.guard_notification() from public, anon, authenticated;
create trigger guard_notification before insert on public.notifications
  for each row execute function public.guard_notification();

create function public.enqueue_event_reminders() returns void
language sql security definer set search_path = '' as $$
  with due as (
    select r.user_id,e.id,e.host_id,e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds
    from public.event_reminders r join public.events e on e.id = r.event_id
    where r.sent_at is null and e.status = 'published' and e.event_status = 'scheduled'
      and e.starts_at > now() and e.starts_at <= now() + make_interval(mins => r.minutes_before)
    for update of r skip locked
  ), sent as (
    insert into public.notifications(user_id,kind,target_id,actor_id,show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds)
    select user_id,'event_reminder',id,host_id,show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds from due
    returning user_id,target_id
  )
  update public.event_reminders r set sent_at = now() from sent
  where r.user_id = sent.user_id and r.event_id = sent.target_id;
$$;
revoke all on function public.enqueue_event_reminders() from public, anon, authenticated;
grant execute on function public.enqueue_event_reminders() to service_role;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('scenetalk-event-reminders','* * * * *','select public.enqueue_event_reminders()');
exception when others then
  raise warning 'Event reminder scheduling unavailable: %', sqlerrm;
end;
$$;
