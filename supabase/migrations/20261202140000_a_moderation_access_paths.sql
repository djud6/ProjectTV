-- Reporter hides must also apply to the security-definer paths that bypass events RLS.
-- A report on an event or on its room hides both from the reporter.
create function public.event_hidden_for_viewer(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.hidden_for_viewer('event',p_event) or public.hidden_for_viewer('room',p_event);
$$;
revoke all on function public.event_hidden_for_viewer(uuid) from public,anon;
grant execute on function public.event_hidden_for_viewer(uuid) to authenticated;

create or replace function public.event_by_invite(p_token uuid) returns setof public.events
language sql stable security definer set search_path = '' as $$
 select e.* from public.events e where e.invite_token=p_token and auth.uid() is not null
 and e.status='published'
 and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
 and not public.is_blocked_between(auth.uid(),e.host_id)
 and not public.event_hidden_for_viewer(e.id);
$$;

create or replace function public.room_access(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.events e join public.room_participants p on p.event_id=e.id
  where e.id=p_event and p.user_id=auth.uid() and p.left_at is null
   and not p.banned and not p.removed and e.status='published'
   and e.event_status='live'
   and (e.visibility='public' or e.host_id=auth.uid() or public.event_member(e.id))
   and public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
   and not public.is_blocked_between(auth.uid(),e.host_id)
   and not public.event_hidden_for_viewer(e.id)
 );
$$;

create or replace function public.join_room(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype; p public.room_participants%rowtype;
begin
 select * into e from public.events where id=p_event for update;
 if auth.uid() is null or not found or e.status<>'published'
 or e.event_status not in ('scheduled','live')
 or not public.scenelock_visible(e.show_id,e.spoiler_edition_id,e.spoiler_episode,e.spoiler_seconds)
 or public.is_blocked_between(auth.uid(),e.host_id)
 or public.event_hidden_for_viewer(e.id)
 or (e.visibility='private' and e.host_id<>auth.uid() and not public.event_member(e.id)) then
  raise exception 'Room unavailable' using errcode='42501';
 end if;
 select * into p from public.room_participants where event_id=p_event and user_id=auth.uid();
 if p.banned or p.removed then raise exception 'Room unavailable' using errcode='42501'; end if;
 if e.event_status='scheduled' and e.host_id<>auth.uid() then
  raise exception 'Room has not started' using errcode='42501';
 end if;
 if e.capacity is not null and (p.user_id is null or p.left_at is not null)
 and (select count(*) from public.room_participants where event_id=p_event and left_at is null and not banned and not removed)>=e.capacity then
  raise exception 'Room is full' using errcode='23514';
 end if;
 if e.event_status='scheduled' then
  update public.events set event_status='live' where id=p_event;
  insert into public.audit_events(actor_id,action,target_type,target_id) values(auth.uid(),'room.start','room',p_event::text);
 end if;
 insert into public.room_participants(event_id,user_id,role,accepted_episode,accepted_seconds,accepted_edition_id,position_accepted)
 values(p_event,auth.uid(),case when e.host_id=auth.uid() then 'host' else 'guest' end,e.room_episode,e.room_seconds,e.room_edition_id,false)
 on conflict(event_id,user_id) do update set left_at=null,joined_at=now(),
 accepted_episode=e.room_episode,accepted_seconds=e.room_seconds,accepted_edition_id=e.room_edition_id,position_accepted=false;
end;
$$;

-- Show B targets' text in /mod: polls have a title, options a label, events a title/description.
create or replace function public.moderation_preview(p_type text,p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.moderation_targets%rowtype; r jsonb;
begin
 if not public.is_moderator() then raise exception 'Unauthorized' using errcode='42501'; end if;
 select * into t from public.moderation_targets where target_type=p_type;
 if not found or to_regclass(format('public.%I',t.table_name)) is null then return null; end if;
 execute format('select to_jsonb(x) from public.%I x where id=$1',t.table_name) into r using p_id;
 return jsonb_build_object('body',coalesce(r->>'body',r->>'bio',r->>'label',nullif(concat_ws(E'\n\n',r->>'title',r->>'description'),'')),
  'status',r->'status','show_id',r->'show_id','spoiler_episode',r->'spoiler_episode','spoiler_seconds',r->'spoiler_seconds','spoiler_edition_id',r->'spoiler_edition_id');
end; $$;
