-- The moderation registry identifies the event table without coupling the console to its schema.
create function public.moderation_quarantined_events()
returns table (target_id uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare t public.moderation_targets%rowtype;
begin
  if not public.is_moderator() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  select * into t from public.moderation_targets where target_type = 'event' and has_boundary;
  if not found or pg_catalog.to_regclass(pg_catalog.format('public.%I', t.table_name)) is null then
    return;
  end if;
  return query execute pg_catalog.format(
    'select x.id, x.created_at from public.%I x where x.status = $1 order by x.created_at, x.id limit 100',
    t.table_name
  ) using 'quarantined'::public.content_status;
end;
$$;
revoke all on function public.moderation_quarantined_events() from public, anon;
grant execute on function public.moderation_quarantined_events() to authenticated;