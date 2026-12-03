-- Per-record provenance; older records retain their parent show's attribution.
alter table public.editions add column source text;
alter table public.seasons add column source text;
alter table public.episodes add column source text;
update public.editions e set source = s.source from public.shows s where s.id = e.show_id;
update public.seasons e set source = s.source from public.shows s where s.id = e.show_id;
update public.episodes e set source = s.source from public.shows s where s.id = e.show_id;
alter table public.editions alter column source set not null;
alter table public.seasons alter column source set not null;
alter table public.episodes alter column source set not null;
grant select (source) on public.episodes to anon, authenticated;

-- Preserve compatibility with seeds and existing catalog writers that inherit show attribution.
create function public.catalog_inherit_source() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.source is null then
    select source into new.source from public.shows where id = new.show_id;
  end if;
  return new;
end;
$$;
create trigger editions_source before insert on public.editions for each row execute function public.catalog_inherit_source();
create trigger seasons_source before insert on public.seasons for each row execute function public.catalog_inherit_source();
create trigger episodes_source before insert on public.episodes for each row execute function public.catalog_inherit_source();

-- Service-only entrypoints keep writes and audit events atomic. The service caller must
-- authenticate the actor first; the functions also verify the actor's current role.
create function public.catalog_write(p_actor uuid, p_record jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_table text := p_record->>'type';
  v_data jsonb := p_record - 'type';
  v_id uuid := coalesce((p_record->>'id')::uuid, gen_random_uuid());
  v_columns text;
  v_updates text;
  v_allowed text[];
begin
  if not exists (select 1 from public.profiles where id = p_actor and role in ('moderator', 'admin')) then
    raise exception 'Not authorized';
  end if;
  v_allowed := case v_table
    when 'shows' then array['id','slug','title','kind','description','source']
    when 'editions' then array['id','show_id','name','is_default','source']
    when 'seasons' then array['id','show_id','season_number','title','source']
    when 'episodes' then array['id','show_id','season_id','episode_order','display_code','title','runtime_seconds','air_date','source']
    else null end;
  if v_allowed is null or exists (select 1 from jsonb_object_keys(v_data) k where not k = any(v_allowed))
    or coalesce(length(trim(v_data->>'source')), 0) = 0 then
    raise exception 'Invalid catalog record';
  end if;
  if v_table = 'episodes' and v_data->>'season_id' is not null and not exists (
    select 1 from public.seasons where id = (v_data->>'season_id')::uuid and show_id = (v_data->>'show_id')::uuid
  ) then raise exception 'Season belongs to another show'; end if;
  -- Moving a season to another show would leave its existing episodes inconsistent.
  if v_table = 'seasons' and exists (
    select 1 from public.episodes where season_id = v_id and show_id <> (v_data->>'show_id')::uuid
  ) then raise exception 'Season has episodes in another show'; end if;
  v_data := v_data || jsonb_build_object('id', v_id);
  select string_agg(format('%I', k), ', '),
         string_agg(format('%I = excluded.%I', k, k), ', ') filter (where k <> 'id')
    into v_columns, v_updates from jsonb_object_keys(v_data) k;
  execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) on conflict (id) do update set %s',
    v_table, v_columns, v_columns, v_table, v_updates) using v_data;
  insert into public.audit_events(actor_id, action, target_type, target_id, details)
    values (p_actor, 'catalog.' || v_table || '.save', v_table, v_id::text, v_data);
  return v_id;
end;
$$;
revoke all on function public.catalog_write(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.catalog_write(uuid, jsonb) to service_role;

create function public.catalog_approve_creator(p_actor uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'Not authorized';
  end if;
  update public.profiles set role = 'creator', updated_at = now() where id = p_user and role = 'user';
  if not found then raise exception 'Only ordinary users can be approved'; end if;
  insert into public.audit_events(actor_id, action, target_type, target_id, details)
    values (p_actor, 'catalog.creator.approve', 'profile', p_user::text, '{"role":"creator"}');
end;
$$;
revoke all on function public.catalog_approve_creator(uuid, uuid) from public, anon, authenticated;
grant execute on function public.catalog_approve_creator(uuid, uuid) to service_role;
