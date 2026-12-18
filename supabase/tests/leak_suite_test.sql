-- All helpers are transaction-local and run with the caller's privileges.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1 behind, 2 caught up, 3 not started, 4 author, 5 moderator.
create function pg_temp.f(n int) returns uuid language sql immutable as $$
  select ('facedead-7000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
$$;
create function pg_temp.viewer(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',coalesce(pg_temp.f(n)::text,''),true);
$$;

insert into auth.users(id,email)
select pg_temp.f(n),'leak-suite-'||n||'@example.test' from generate_series(1,5) n;
update public.profiles set onboarded_at=now() where onboarded_at is null;
update public.profiles set role='creator',is_private=false where id=pg_temp.f(4);
update public.profiles set role='moderator' where id=pg_temp.f(5);
insert into public.shows(id,slug,title,source)
values (pg_temp.f(10),'leak-suite','Leak suite','test fixture');
insert into public.seasons(id,show_id,season_number)
select pg_temp.f(10+n),pg_temp.f(10),n from generate_series(1,2) n;
insert into public.editions(id,show_id,name,is_default) values
  (pg_temp.f(13),pg_temp.f(10),'Broadcast',true),
  (pg_temp.f(14),pg_temp.f(10),'Alternate',false);
insert into public.episodes(id,show_id,season_id,episode_order,display_code,title)
select pg_temp.f(20+n),pg_temp.f(10),pg_temp.f(11+(n-1)/3),n,
  format('S%sE%s',1+(n-1)/3,1+(n-1)%3),case when n=5 then 'Cobalt twist' end
from generate_series(1,6) n;

-- First deliver to eligible recipients, then rewind to test reads of existing inbox rows.
insert into public.viewer_progress(user_id,show_id,edition_id,episode_order,position_seconds,episode_completed)
select pg_temp.f(n),pg_temp.f(10),pg_temp.f(case when n=1 then 14 else 13 end),6,0,true
from generate_series(1,4) n;
insert into public.comments(id,author_id,episode_id,body,status,spoiler_episode)
values (pg_temp.f(30),pg_temp.f(4),pg_temp.f(25),'Cobalt post','published',5);
insert into public.comments(id,author_id,episode_id,parent_id,body,status,spoiler_episode)
values (pg_temp.f(31),pg_temp.f(4),pg_temp.f(25),pg_temp.f(30),'Cobalt reply','published',5);

set local role service_role;
insert into public.notifications(user_id,kind,target_id,actor_id,show_id,spoiler_episode)
select pg_temp.f(n),'reply',pg_temp.f(31),pg_temp.f(4),pg_temp.f(10),5 from generate_series(1,3) n;
reset role;
-- Direct insert bypassing notify() with a stale, permissive boundary. Target RLS must still win.
insert into public.notifications(user_id,kind,target_id,actor_id,show_id,spoiler_episode)
select pg_temp.f(n),'mention',pg_temp.f(30),pg_temp.f(4),pg_temp.f(10),0 from generate_series(1,3) n;
select is((select count(*) from public.notifications where show_id=pg_temp.f(10)),6::bigint,
  'both notifications actually stored for each viewer');
update public.viewer_progress set episode_order=2 where user_id=pg_temp.f(1);
delete from public.viewer_progress where user_id=pg_temp.f(3);
set local role service_role;
insert into public.notifications(user_id,kind,target_id,actor_id,show_id,spoiler_episode)
select pg_temp.f(n),'mention',pg_temp.f(31),pg_temp.f(4),pg_temp.f(10),0 from (values(1),(3)) t(n);
reset role;
select is((select count(*) from public.notifications where show_id=pg_temp.f(10)),6::bigint,
  'service writes cannot deliver locked targets with forged show-level boundaries');

insert into public.polls(id,episode_id,show_id,spoiler_episode,author_id,title,status)
values (pg_temp.f(40),pg_temp.f(25),pg_temp.f(10),5,pg_temp.f(4),'Cobalt poll','published');
insert into public.poll_options(id,poll_id,show_id,spoiler_episode,label,position,status)
values (pg_temp.f(41),pg_temp.f(40),pg_temp.f(10),5,'Cobalt option',0,'published');

-- Episode 6 cards inherit episode 5. Reclassify the behind viewer's next card up
-- to 5, and the neutral room card down to 2 so they can join the episode 5 room.
insert into public.events(id,host_id,author_id,episode_id,title,description,starts_at,
  host_time_zone,visibility,status,invite_token)
select pg_temp.f(n),pg_temp.f(4),pg_temp.f(4),pg_temp.f(ep),label,label,now()+interval '1 day',
  'UTC',access_type,'published',pg_temp.f(n+100)
from (values (50,26,'Cobalt public','public'),(51,26,'Cobalt private','private'),
             (52,25,'Live discussion','public'),(53,23,'Cobalt next','public')) t(n,ep,label,access_type);
update public.events set spoiler_episode=2 where id=pg_temp.f(52);
update public.events set spoiler_episode=5 where id=pg_temp.f(53);

-- Branding cannot legally carry an episode boundary. Test the constraint,
-- pending review and blocking, plus the creator's gated event listing below.
insert into public.creator_pages(user_id,show_id,tagline,bio,accent_color)
values (pg_temp.f(4),pg_temp.f(10),'Test creator','Safe branding','#abcdef');
select throws_ok($$update public.creator_pages set spoiler_episode=5 where user_id=pg_temp.f(4)$$,
  '23514',null,'creator branding cannot be episode-specific');

set local role authenticated;
select pg_temp.viewer(4);
select public.vote_poll(pg_temp.f(40),pg_temp.f(41));
select public.join_room(pg_temp.f(52));
select public.accept_room_position(pg_temp.f(52),5,0,null);
insert into public.chat_messages(event_id,body) values (pg_temp.f(52),'Cobalt chat');
select pg_temp.viewer(1);
insert into public.follows(follower_id,followee_id) values (auth.uid(),pg_temp.f(4));
select public.join_room(pg_temp.f(52));
select pg_temp.viewer(3);
insert into public.follows(follower_id,followee_id) values (auth.uid(),pg_temp.f(4));
select pg_temp.viewer(2);
insert into public.follows(follower_id,followee_id) values (auth.uid(),pg_temp.f(4));
select public.join_room(pg_temp.f(52));
select is((select count(*) from public.chat_messages where event_id=pg_temp.f(52)),0::bigint,
  'even completed saved progress and membership do not imply room consent');
select public.accept_room_position(pg_temp.f(52),5,0,null);
reset role;

-- Only a denied read may substitute for an empty result. Other SQL errors
-- propagate, and a missing grant can never satisfy a positive control.
create function pg_temp.probe(label text, query_text text, expected int) returns text
language plpgsql security invoker as $$
declare actual int;
begin
  begin
    execute 'select count(*) from ('||query_text||') as hits' into actual;
  exception when insufficient_privilege then
    return ok(expected=0,label||' (permission denied)');
  end;
  return is(actual,expected,label);
end;
$$;

create function pg_temp.check_surfaces(who text, unlocked boolean, consent boolean,
  blocked boolean default false, next_match boolean default false)
returns setof text language plpgsql security invoker as $suite$
declare
  visible int := (unlocked and not blocked)::int;
  r record;
begin
  for r in select * from (values
    ('episode thread','select body from public.comments where episode_id=pg_temp.f(25)',2*visible),
    ('replies','select body from public.comments where parent_id=pg_temp.f(30)',visible),
    ('permalink','select id from public.comments where id=pg_temp.f(30)',visible),
    ('profile activity','select body from public.comments where author_id=pg_temp.f(4)
       and public.profile_activity_visible(author_id)',2*visible),
    ('comment search',$$select body from public.comments where body ilike '%Cobalt%' and deleted_at is null$$,2*visible),
    ('catalog titles','select title from public.visible_episode_titles(pg_temp.f(10)) where episode_order=5',unlocked::int),
    ('title search',$$select title from public.search_episode_titles('Cobalt') where episode_id=pg_temp.f(25)$$,unlocked::int),
    ('poll','select title from public.polls where id=pg_temp.f(40)',visible),
    ('option','select label from public.poll_options where id=pg_temp.f(41)',visible),
    ('results','select * from public.poll_results(pg_temp.f(40))',visible),
    ('public card','select title,description from public.events where id=pg_temp.f(50)',visible),
    ('invite','select title,description from public.event_by_invite(pg_temp.f(151))',visible),
    ('creator events','select title from public.events where host_id=pg_temp.f(4) and id=pg_temp.f(50)',visible),
    ('social','select title from public.social_events where id=pg_temp.f(50)',visible),
    ('following','select title from public.following_events where id=pg_temp.f(50)',visible),
    ('watch with me','select title from public.watch_with_me where id in (pg_temp.f(50),pg_temp.f(53))',
       visible*next_match::int),
    ('chat replay','select body from public.chat_messages where event_id=pg_temp.f(52)',(consent and not blocked)::int),
    ('service inbox','select id from public.notifications where target_id=pg_temp.f(31)',visible),
    ('stale inbox','select id from public.notifications where target_id=pg_temp.f(30)',visible),
    ('creator branding','select bio from public.creator_pages where user_id=pg_temp.f(4)',visible)
  ) as probes(surface,sql_text,wanted) loop
    return next pg_temp.probe(who||' / '||r.surface,r.sql_text,r.wanted);
  end loop;
  return next throws_ok('select title from public.episodes','42501',null,who||' / raw episode titles');
  return next throws_ok('select * from public.poll_votes','42501',null,who||' / raw vote snapshots');
  return next throws_ok($$select public.moderation_preview('comment',pg_temp.f(30))$$,
    '42501',null,who||' / moderator preview');
end;
$suite$;

set local role anon;
select pg_temp.viewer(null);
select * from pg_temp.check_surfaces('signed out',false,false);
set local role authenticated;
select pg_temp.viewer(3);
select * from pg_temp.check_surfaces('not started',false,false);
select pg_temp.viewer(1);
select * from pg_temp.check_surfaces('behind',false,false);
select public.accept_room_position(pg_temp.f(52),5,0,null);
select * from pg_temp.check_surfaces('behind after room consent',false,true);
select is((select episode_order from public.viewer_progress where show_id=pg_temp.f(10)
  and user_id=auth.uid()),2,'room consent leaves saved progress at S1E2');
select public.join_room(pg_temp.f(52));
select is((select count(*) from public.chat_messages where event_id=pg_temp.f(52)),0::bigint,
  'rejoining requires fresh consent before replay');

select pg_temp.viewer(2);
select is((select count(*) from public.creator_pages where user_id=pg_temp.f(4)),0::bigint,
  'even caught-up viewers cannot see unreviewed branding');
reset role;
update public.creator_pages set status='published' where user_id=pg_temp.f(4);
set local role authenticated;
select * from pg_temp.check_surfaces('caught up',true,true);
select is((select votes from public.poll_results(pg_temp.f(40))),1::bigint,'eligible vote counted');
select is((select spoiler_episode from public.chat_messages where event_id=pg_temp.f(52)),5,
  'room chat stays at S2E2 despite earlier card boundary');

-- There is no next episode after the finale. Move the control back one
-- completed episode so the S2E3 card is a genuine Watch With Me candidate.
reset role;
update public.viewer_progress set episode_order=5 where user_id=pg_temp.f(2);
set local role authenticated;
select * from pg_temp.check_surfaces('caught up through S2E2',true,true,false,true);

insert into public.blocks(blocker_id,blocked_id) values (auth.uid(),pg_temp.f(4));
select * from pg_temp.check_surfaces('viewer blocks author',true,true,true,true);
delete from public.blocks where blocker_id=auth.uid() and blocked_id=pg_temp.f(4);
-- Blocking deletes follows. Restore the positive control before reversing direction.
insert into public.follows(follower_id,followee_id) values (auth.uid(),pg_temp.f(4));
select * from pg_temp.check_surfaces('unblocked',true,true,false,true);
select pg_temp.viewer(4);
insert into public.blocks(blocker_id,blocked_id) values (auth.uid(),pg_temp.f(2));
select pg_temp.viewer(2);
select * from pg_temp.check_surfaces('author blocks viewer',true,true,true,true);

select pg_temp.viewer(5);
select is(public.moderation_preview('comment',pg_temp.f(30))->>'body','Cobalt post',
  'moderator can review the exact locked comment without saved progress');
reset role;
select * from finish();
rollback;
