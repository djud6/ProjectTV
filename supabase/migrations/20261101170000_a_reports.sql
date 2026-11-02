-- A5: registry entries are trusted identifiers, writable only by migrations/admins.
create table public.moderation_targets (
 target_type text primary key, table_name name not null, author_column name not null default 'author_id', has_boundary boolean not null default true
);
alter table public.moderation_targets enable row level security;
revoke all on public.moderation_targets from anon, authenticated;
-- 'comment' is registered below via register_moderation_target, which also attaches its policies.
insert into public.moderation_targets values ('profile','profiles','id',false);
alter table public.profiles add column suspended_until timestamptz;
create function public.is_suspended(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles where id = uid and suspended_until > now());
$$;
create table public.reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 target_type text not null references public.moderation_targets(target_type), target_id uuid not null,
 kind text not null check(kind in ('spoiler','abuse','spam','other')),
 note text check(length(note) <= 1000), status text not null default 'open' check(status in ('open','resolved')),
 resolution_note text check(length(resolution_note) <= 1000), created_at timestamptz not null default now(),
 unique(reporter_id,target_type,target_id)
);
create index reports_queue on public.reports(status,kind,created_at);
alter table public.reports enable row level security;
create policy reports_read on public.reports for select to authenticated using(reporter_id = auth.uid() or public.is_moderator());
create policy reports_insert on public.reports for insert to authenticated with check(reporter_id = auth.uid() and status = 'open' and resolution_note is null);
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
grant insert(reporter_id,target_type,target_id,kind,note) on public.reports to authenticated;
create table public.report_hides (
 viewer_id uuid not null references public.profiles(id) on delete cascade,
 target_type text not null, target_id uuid not null, primary key(viewer_id,target_type,target_id)
);
alter table public.report_hides enable row level security;
revoke all on public.report_hides from anon, authenticated;
create function public.hidden_for_viewer(target_type text, target_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.report_hides h where h.viewer_id = auth.uid() and h.target_type = $1 and h.target_id = $2);
$$;
-- Invoker trigger deliberately checks target existence THROUGH its SELECT RLS.
create function public.validate_report() returns trigger language plpgsql set search_path = '' as $$
declare t record; present boolean;
begin
 select * into t from public.moderation_target_info(new.target_type);
 if t.table_name is null or to_regclass(format('public.%I',t.table_name)) is null then raise exception 'Unavailable target'; end if;
 execute format('select exists(select 1 from public.%I where id = $1)',t.table_name) into present using new.target_id;
 if not present then raise exception 'Unavailable target'; end if;
 return new;
end; $$;
create function public.moderation_target_info(p_type text) returns setof public.moderation_targets
language sql stable security definer set search_path = '' as $$ select * from public.moderation_targets where target_type = p_type; $$;
create trigger reports_validate before insert on public.reports for each row execute function public.validate_report();
create function public.process_report() returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.moderation_targets%rowtype; n integer; changed integer;
begin
 perform pg_advisory_xact_lock(hashtextextended('report-user:' || new.reporter_id::text,0));
 if (select count(*) from public.reports where reporter_id = new.reporter_id and created_at > now() - interval '1 hour') > 10 then
 raise exception 'report_rate_limited' using errcode = 'P0001'; end if;
 if new.kind = 'spoiler' then
 perform pg_advisory_xact_lock(hashtextextended(new.target_type || ':' || new.target_id::text,0));
 insert into public.report_hides values(new.reporter_id,new.target_type,new.target_id) on conflict do nothing;
 select * into t from public.moderation_targets where target_type = new.target_type;
 select count(distinct reporter_id) into n from public.reports where target_type = new.target_type and target_id = new.target_id and kind = 'spoiler' and status = 'open';
 if n >= 3 and t.has_boundary then
 execute format('update public.%I set status = ''quarantined'' where id = $1 and status = ''published''',t.table_name) using new.target_id;
 get diagnostics changed = row_count;
 if changed > 0 then
 insert into public.audit_events(actor_id,action,target_type,target_id,reason) values(null,'content.auto_quarantine',new.target_type,new.target_id::text,'Three distinct spoiler reports');
 end if;
 end if;
 end if;
 return new;
end; $$;
create trigger reports_process after insert on public.reports for each row execute function public.process_report();
create table public.moderation_appeals (
 id uuid primary key default gen_random_uuid(), author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 target_type text not null references public.moderation_targets, target_id uuid not null,
 note text not null check(length(trim(note)) between 1 and 1000), status text not null default 'open' check(status in ('open','resolved')),
 resolution_note text, created_at timestamptz not null default now(), unique(target_type,target_id)
);
alter table public.moderation_appeals enable row level security;
revoke all on public.moderation_appeals from anon,authenticated;
grant select on public.moderation_appeals to authenticated;
create policy appeals_read on public.moderation_appeals for select to authenticated using(author_id = auth.uid() or public.is_moderator());
create function public.appeal_content(p_type text,p_id uuid,p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.moderation_targets%rowtype; eligible boolean;
begin
 if auth.uid() is null then raise exception 'Unauthorized' using errcode='42501'; end if;
 select * into t from public.moderation_targets where target_type=p_type and has_boundary;
 if not found then raise exception 'Invalid target'; end if;
 execute format('select exists(select 1 from public.%I where id=$1 and %I=$2 and status=''removed'')',t.table_name,t.author_column) into eligible using p_id,auth.uid();
 if not eligible then raise exception 'Unauthorized' using errcode='42501'; end if;
 insert into public.moderation_appeals(author_id,target_type,target_id,note) values(auth.uid(),p_type,p_id,p_note);
end; $$;
create function public.moderate_content(p_type text,p_id uuid,p_action text,p_note text,p_episode integer default null,p_seconds integer default null,p_edition uuid default null,p_until timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.moderation_targets%rowtype; author uuid; show uuid; affected integer;
begin
 if not public.is_moderator() then raise exception 'Unauthorized' using errcode='42501'; end if;
 if length(trim(coalesce(p_note,''))) not between 1 and 1000 then raise exception 'Resolution note required'; end if;
 select * into t from public.moderation_targets where target_type=p_type;
 if not found then raise exception 'Invalid target'; end if;
 execute format('select %I from public.%I where id=$1 for update',t.author_column,t.table_name) into author using p_id;
 get diagnostics affected = row_count;
 if affected = 0 then raise exception 'Missing target'; end if;
 if p_action in ('warn','suspend') and author is null then raise exception 'Missing author'; end if;
 if p_action in ('hide','remove','restore') and t.has_boundary then
 execute format('update public.%I set status=$2::public.content_status where id=$1',t.table_name) using p_id,case p_action when 'hide' then 'quarantined' when 'remove' then 'removed' else 'published' end;
 elsif p_action='reclassify' and t.has_boundary then
 execute format('select show_id from public.%I where id=$1',t.table_name) into show using p_id;
 if p_episode is null or p_episode < 0 or p_seconds < 0 or (p_episode > 0 and not exists(select 1 from public.episodes where show_id=show and episode_order=p_episode)) or (p_edition is not null and not exists(select 1 from public.editions where id=p_edition and show_id=show)) then raise exception 'Invalid boundary'; end if;
 execute format('update public.%I set spoiler_episode=$2,spoiler_seconds=$3,spoiler_edition_id=$4 where id=$1',t.table_name) using p_id,p_episode,p_seconds,p_edition;
 elsif p_action='suspend' then
 if p_until is null or p_until <= now() then raise exception 'Future suspension required'; end if;
 update public.profiles set suspended_until=p_until where id=author;
 elsif p_action <> 'warn' then raise exception 'Invalid action';
 end if;
 insert into public.audit_events(actor_id,action,target_type,target_id,reason,details) values(auth.uid(),'content.' || p_action,p_type,p_id::text,p_note,jsonb_build_object('episode',p_episode,'seconds',p_seconds,'edition',p_edition,'suspended_until',p_until,'author_id',author));
 update public.reports set status='resolved',resolution_note=p_note where target_type=p_type and target_id=p_id and status='open';
 update public.moderation_appeals set status='resolved',resolution_note=p_note where target_type=p_type and target_id=p_id and status='open';
end; $$;
-- Preview is moderator-only, deliberately bypassing content RLS for safety review.
-- Return only configured content fields and boundary; never episode titles.
create function public.moderation_preview(p_type text,p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.moderation_targets%rowtype; r jsonb;
begin
 if not public.is_moderator() then raise exception 'Unauthorized' using errcode='42501'; end if;
 select * into t from public.moderation_targets where target_type=p_type;
 if not found or to_regclass(format('public.%I',t.table_name)) is null then return null; end if;
 execute format('select to_jsonb(x) from public.%I x where id=$1',t.table_name) into r using p_id;
 return jsonb_build_object('body',coalesce(r->'body',r->'bio'),'status',r->'status','show_id',r->'show_id','spoiler_episode',r->'spoiler_episode','spoiler_seconds',r->'spoiler_seconds','spoiler_edition_id',r->'spoiler_edition_id');
end; $$;
revoke execute on function public.process_report(),public.validate_report() from public,anon,authenticated;
revoke execute on function public.moderate_content(text,uuid,text,text,integer,integer,uuid,timestamptz),public.appeal_content(text,uuid,text),public.moderation_preview(text,uuid) from public,anon;
grant execute on function public.moderate_content(text,uuid,text,text,integer,integer,uuid,timestamptz),public.appeal_content(text,uuid,text),public.moderation_preview(text,uuid) to authenticated;
-- Content owners call this from their migration AFTER their table and base RLS exist.
-- Restrictive policies cannot accidentally OR away SceneLock or the author's hide.
create function public.register_moderation_target(p_type text,p_table name,p_author name default 'author_id') returns void
language plpgsql set search_path = '' as $$
begin
 insert into public.moderation_targets(target_type,table_name,author_column,has_boundary)
 values(p_type,p_table,p_author,true) on conflict(target_type) do update set table_name=excluded.table_name,author_column=excluded.author_column,has_boundary=true;
 execute format('create policy moderation_hides on public.%I as restrictive for select using (public.is_moderator() or (not public.hidden_for_viewer(%L,id) and not public.is_blocked_between(auth.uid(),%I)))',p_table,p_type,p_author);
 execute format('create policy moderation_suspension on public.%I as restrictive for insert with check (not public.is_suspended(auth.uid()))',p_table);
 execute format('create policy moderation_suspension_update on public.%I as restrictive for update using (not public.is_suspended(auth.uid())) with check (not public.is_suspended(auth.uid()))',p_table);
end; $$;
revoke execute on function public.register_moderation_target(text,name,name) from public,anon,authenticated;
select public.register_moderation_target('comment','comments');

-- Profile reports have no content status, but still honor the reporter's immediate hide.
create policy moderation_profile_hides on public.profiles as restrictive for select using (
 public.is_moderator() or not public.hidden_for_viewer('profile',id)
);
