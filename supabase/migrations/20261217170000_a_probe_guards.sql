-- A7 security follow-up. is_blocked_between(a, b) and is_suspended(uid) are executable by API roles
-- (RLS policies call them as the invoker), so any user could ask "has A blocked B?" or "is C
-- suspended?" about strangers. Every policy passes the caller as one side, so refuse calls made in
-- an API client role (anon/authenticated) about other people. Moderators, the service role and
-- background jobs are unaffected; the answers themselves are unchanged.

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if current_setting('role', true) in ('anon', 'authenticated')
     and auth.uid() is distinct from a and auth.uid() is distinct from b and not public.is_moderator() then
    raise exception 'Unavailable' using errcode = '42501';
  end if;
  return exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
end;
$$;

create or replace function public.is_suspended(uid uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if current_setting('role', true) in ('anon', 'authenticated')
     and auth.uid() is distinct from uid and not public.is_moderator() then
    raise exception 'Unavailable' using errcode = '42501';
  end if;
  return exists (select 1 from public.profiles where id = uid and suspended_until > now());
end;
$$;
