-- Keep user_id as the creator upsert key and expose the registry's standard id. Creator branding
-- stays show-level (spoiler_episode = 0): moderators publish or remove it, they don't reclassify it.
alter table public.creator_pages add column id uuid generated always as (user_id) stored;
select public.register_moderation_target('creator_page','creator_pages','user_id');

create or replace function public.moderation_preview(p_type text,p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.moderation_targets%rowtype; r jsonb;
begin
 if public.is_moderator() is not true then raise exception 'Unauthorized' using errcode='42501'; end if;
 select * into t from public.moderation_targets where target_type=p_type;
 if not found or to_regclass(format('public.%I',t.table_name)) is null then return null; end if;
 execute format('select to_jsonb(x) from public.%I x where id=$1',t.table_name) into r using p_id;
 return jsonb_build_object('body',case when p_type='creator_page' then concat_ws(E'\n\n',r->>'tagline',r->>'bio')
   else coalesce(r->>'body',r->>'bio',r->>'label',nullif(concat_ws(E'\n\n',r->>'title',r->>'description'),'')) end,
  'status',r->'status','show_id',r->'show_id','spoiler_episode',r->'spoiler_episode','spoiler_seconds',r->'spoiler_seconds','spoiler_edition_id',r->'spoiler_edition_id');
end; $$;

create index audit_screen_hold_lookup on public.audit_events(target_type,target_id,created_at desc,id desc)
  where action='content.screen_hold';

create function public.screened_queue(p_after timestamptz default null, p_type text default null, p_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sources text; result jsonb;
begin
  if public.is_moderator() is not true then raise exception 'Unauthorized' using errcode='42501'; end if;
  -- Room and event reports point to the same row. Options share their poll's creation time.
  select string_agg(format(
    'select %L::text as target_type, x.id, x.show_id, x.spoiler_episode, %s as queued_at
       from public.%I x where x.status=''quarantined''',
    target_type, case table_name
      when 'creator_pages' then 'x.updated_at'
      when 'poll_options' then '(select p.created_at from public.polls p where p.id=x.poll_id)'
      else 'x.created_at' end, table_name), ' union all ')
  into sources from (
    select distinct on (table_name) table_name,target_type from public.moderation_targets
    where has_boundary order by table_name,target_type
  ) targets;

  execute format($query$
    with held as materialized (%s), page as (
      select *, count(*) over () > 50 as has_more from held
      where $1 is null or (queued_at,target_type,id) > ($1,$2,$3)
      order by queued_at,target_type,id limit 50
    )
    select jsonb_build_object('total',(select count(*) from held),
      'has_more',coalesce(bool_or(q.has_more),false),
      'items',coalesce(jsonb_agg(jsonb_build_object(
        'target_type',q.target_type,'target_id',q.id,'queued_at',q.queued_at,
        'show',s.title,'code',e.display_code,'preview',public.moderation_preview(q.target_type,q.id),
        'reason',(select a.reason from public.audit_events a
          where a.target_type=q.target_type and a.target_id=q.id::text and a.action='content.screen_hold'
          order by a.created_at desc,a.id desc limit 1)
      ) order by q.queued_at,q.target_type,q.id),'[]'::jsonb))
    from page q left join public.shows s on s.id=q.show_id
    left join public.episodes e on e.show_id=q.show_id and e.episode_order=q.spoiler_episode
  $query$,sources) into result using p_after,p_type,p_id;
  return result;
end; $$;
revoke all on function public.screened_queue(timestamptz,text,uuid) from public,anon;
grant execute on function public.screened_queue(timestamptz,text,uuid) to authenticated;
