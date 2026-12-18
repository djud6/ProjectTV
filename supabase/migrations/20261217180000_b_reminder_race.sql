alter table public.event_reminders add column sent_for_starts_at timestamptz;

-- Preserve legacy deliveries where the current start fits the original window.
update public.event_reminders r set sent_for_starts_at = e.starts_at
from public.events e
where r.event_id = e.id and r.sent_at is not null
  and e.starts_at > r.sent_at and e.starts_at <= r.sent_at + make_interval(mins => r.minutes_before);

-- Keep the display reset. A concurrent worker can still write the old start
-- afterwards, so delivery eligibility must not depend on this trigger.
create or replace function public.reset_rescheduled_reminders() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.event_reminders set sent_at = null, sent_for_starts_at = null
  where event_id = new.id and sent_at is not null and sent_for_starts_at is distinct from new.starts_at;
  return new;
end;
$$;

create or replace function public.enqueue_event_reminders() returns void
language sql security definer set search_path = '' as $$
  with due as (
    select r.user_id,e.id,e.starts_at,e.host_id,e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds
    from public.event_reminders r join public.events e on e.id = r.event_id
    where r.sent_for_starts_at is distinct from e.starts_at
      and e.status = 'published' and e.event_status = 'scheduled'
      and e.starts_at > now() and e.starts_at <= now() + make_interval(mins => r.minutes_before)
    for update of r skip locked
  ), sent as (
    insert into public.notifications(user_id,kind,target_id,actor_id,show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds)
    select user_id,'event_reminder',id,host_id,show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds from due
    returning user_id,target_id
  )
  update public.event_reminders r
  set sent_at = now(), sent_for_starts_at = due.starts_at
  from sent join due on due.user_id = sent.user_id and due.id = sent.target_id
  where r.user_id = sent.user_id and r.event_id = sent.target_id;
$$;
revoke all on function public.enqueue_event_reminders() from public, anon, authenticated;
grant execute on function public.enqueue_event_reminders() to service_role;
