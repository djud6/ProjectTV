-- Hosts cannot update their guests' reminder rows directly.
create function public.reset_rescheduled_reminders() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.event_reminders set sent_at = null
  where event_id = new.id and sent_at is not null;
  return new;
end;
$$;
revoke all on function public.reset_rescheduled_reminders() from public, anon, authenticated;

create trigger reset_rescheduled_reminders
  after update of starts_at on public.events
  for each row when (old.starts_at is distinct from new.starts_at)
  execute function public.reset_rescheduled_reminders();
