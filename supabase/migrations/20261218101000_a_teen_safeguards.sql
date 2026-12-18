-- A1 teen safeguards (decision 2026-12-18, modelled on TikTok's defaults). Onboarding records only
-- when a minor stops being one, rounded up to the first of the following month (never the birth
-- date); adults have null. Not client-writable. Minors can't be approved as creators, and since only
-- creators/moderators/admins can host public events, they can't host public events either.

alter table public.profiles add column minor_until date;

create or replace function public.is_minor(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select minor_until > current_date from public.profiles where id = p_user), false);
$$;
revoke all on function public.is_minor(uuid) from public, anon, authenticated;

create or replace function public.catalog_approve_creator(p_actor uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'Not authorized';
  end if;
  if public.is_minor(p_user) then
    raise exception 'Creators must be adults';
  end if;
  update public.profiles set role = 'creator', updated_at = now() where id = p_user and role = 'user';
  if not found then raise exception 'Only ordinary users can be approved'; end if;
  insert into public.audit_events(actor_id, action, target_type, target_id, details)
    values (p_actor, 'catalog.creator.approve', 'profile', p_user::text, '{"role":"creator"}');
end;
$$;
revoke all on function public.catalog_approve_creator(uuid, uuid) from public, anon, authenticated;
grant execute on function public.catalog_approve_creator(uuid, uuid) to service_role;
