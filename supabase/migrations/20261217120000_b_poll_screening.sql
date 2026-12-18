-- Only server moderation can publish saved poll text. Preserve the RPC grants.
create or replace function public.create_poll(p_episode uuid,p_event uuid,p_title text,p_options jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare ep record; ev public.events%rowtype; k uuid; item jsonb; n int:=0; boundary int;
begin
 if auth.uid() is null or public.is_suspended(auth.uid()) or ((p_episode is null)=(p_event is null)) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('poll:'||auth.uid()::text,0));
 if (select count(*) from public.polls where author_id=auth.uid() and created_at>clock_timestamp()-interval '1 hour')>=5 then
  raise exception 'Poll creation limit reached' using errcode='23514';
 end if;
 if p_event is not null then
  select * into ev from public.events where id=p_event for update;
  if not found or ev.host_id is distinct from auth.uid() or ev.event_status not in ('scheduled','live') or not public.poll_scope_access(p_event) then
   raise exception 'Unavailable' using errcode='42501';
  end if;
  select show_id,episode_order into strict ep from public.episodes where id=ev.episode_id;
 else
  select show_id,episode_order into ep from public.episodes where id=p_episode;
  if not found then raise exception 'Unavailable' using errcode='42501'; end if;
 end if;
 if not public.scenelock_visible(ep.show_id,null,ep.episode_order,null) then
  raise exception 'Unavailable' using errcode='42501';
 end if;
 if p_options is null or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options) not between 2 and 6 then
  raise exception 'Use 2 to 6 options' using errcode='23514';
 end if;
 insert into public.polls(episode_id,event_id,show_id,spoiler_episode,author_id,title,status)
 values(p_episode,p_event,ep.show_id,ep.episode_order,auth.uid(),btrim(p_title),'pending') returning id into k;
 for item in select value from jsonb_array_elements(p_options) loop
  boundary:=(item->>'episode')::int;
  if boundary is null or boundary<ep.episode_order then raise exception 'Invalid option boundary' using errcode='23514'; end if;
  insert into public.poll_options(poll_id,show_id,spoiler_episode,author_id,label,position,status)
  values(k,ep.show_id,boundary,auth.uid(),btrim(item->>'label'),n,'pending');
  n:=n+1;
 end loop;
 return k;
end;
$$;

drop function public.poll_text_status(text);
