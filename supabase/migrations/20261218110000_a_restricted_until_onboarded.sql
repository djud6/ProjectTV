-- A1 age gate in the database (decision 2026-12-18). Onboarding, which includes the minimum-age
-- check, is the only thing that sets onboarded_at. Until then an account is restricted exactly like
-- a suspended one, so the raw Supabase API can't be used to skip the gate.
--
-- 1. is_suspended() also covers "not onboarded yet". Every policy and RPC that already refuses
--    suspended users now refuses these accounts too. The probe guard from 20261217170000 is kept.
-- 2. A BEFORE INSERT trigger on each user-content table catches the paths that don't check
--    is_suspended. Triggers also fire inside SECURITY DEFINER RPCs, so no RPC bodies are rewritten.
--    Service-role and background inserts (auth.uid() is null) are unaffected. Progress, favourites
--    and blocks stay open: onboarding needs the first two, and blocking is a safety action.

create or replace function public.is_suspended(uid uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if current_setting('role', true) in ('anon', 'authenticated')
     and auth.uid() is distinct from uid and not public.is_moderator() then
    raise exception 'Unavailable' using errcode = '42501';
  end if;
  return exists (
    select 1 from public.profiles where id = uid and (onboarded_at is null or suspended_until > now())
  );
end;
$$;

create function public.refuse_restricted_writer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and public.is_suspended(auth.uid()) then
    raise exception 'Account restricted' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.refuse_restricted_writer() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['comments', 'chat_messages', 'events', 'rsvps', 'room_participants', 'polls',
    'poll_options', 'poll_votes', 'follows', 'reports', 'creator_pages', 'event_reminders']
  loop
    execute format('create trigger a_refuse_restricted_writer before insert on public.%I
      for each row execute function public.refuse_restricted_writer()', t);
  end loop;
end;
$$;
