alter table public.events
  drop constraint events_host_id_fkey,
  alter column host_id drop not null,
  add constraint events_host_id_fkey foreign key (host_id)
    references public.profiles(id) on delete set null,
  -- Room RPCs require scheduled/live events. A NULL host must never pass their <> checks.
  add constraint events_active_host check (
    host_id is not null or event_status in ('ended','cancelled')
  );

create function public.cleanup_hosted_events_and_chat() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.events
  set event_status = case when starts_at >= now() then 'cancelled' else 'ended' end
  where host_id = old.id and event_status in ('scheduled','live');

  delete from public.chat_messages where author_id = old.id;

  -- prepare_poll_option copies the parent author during FK updates.
  update public.polls set author_id = null where author_id = old.id;
  return old;
end;
$$;
revoke all on function public.cleanup_hosted_events_and_chat() from public, anon, authenticated;

create trigger cleanup_hosted_events_and_chat before delete on public.profiles
for each row execute function public.cleanup_hosted_events_and_chat();
