-- Comments: SceneLock leak tests and server-computed boundaries. Run with `npm run test:db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'mid-c@example.test'),     -- in E2 at 10:00
  ('00000000-0000-0000-0000-0000000000c2', 'done-c@example.test'),    -- finished E5
  ('00000000-0000-0000-0000-0000000000c3', 'blocker-c@example.test'); -- finished E5, blocks c2
update public.profiles set onboarded_at=now() where onboarded_at is null;

insert into public.shows (id, slug, title, source)
values ('10000000-0000-0000-0000-0000000000c0', 'comments-show', 'Comments Show', 'test fixture');
insert into public.editions (id, show_id, name, is_default)
values ('20000000-0000-0000-0000-0000000000c0', '10000000-0000-0000-0000-0000000000c0', 'Broadcast', true);
insert into public.episodes (id, show_id, episode_order, display_code) values
  ('30000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000c0', 1, 'E1'),
  ('30000000-0000-0000-0000-0000000000c2', '10000000-0000-0000-0000-0000000000c0', 2, 'E2'),
  ('30000000-0000-0000-0000-0000000000c3', '10000000-0000-0000-0000-0000000000c0', 3, 'E3'),
  ('30000000-0000-0000-0000-0000000000c5', '10000000-0000-0000-0000-0000000000c0', 5, 'E5');
insert into public.viewer_progress (user_id, show_id, edition_id, episode_order, position_seconds, episode_completed) values
  ('00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000c0', '20000000-0000-0000-0000-0000000000c0', 2, 600, false),
  ('00000000-0000-0000-0000-0000000000c2', '10000000-0000-0000-0000-0000000000c0', '20000000-0000-0000-0000-0000000000c0', 5, 0, true),
  ('00000000-0000-0000-0000-0000000000c3', '10000000-0000-0000-0000-0000000000c0', '20000000-0000-0000-0000-0000000000c0', 5, 0, true);
insert into public.blocks (blocker_id, blocked_id)
values ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000c2');

-- Fixtures written by "screening" (no auth.uid(), so privileged), all by done-c.
insert into public.comments (id, author_id, episode_id, body, status, spoiler_episode) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c2', '30000000-0000-0000-0000-0000000000c1', 'E1 chat', 'published', 1),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c2', '30000000-0000-0000-0000-0000000000c3', 'E3 spoiler', 'published', 3),
  ('40000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000c2', '30000000-0000-0000-0000-0000000000c1', 'E1 unscreened', 'pending', 1),
  ('40000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-0000000000c2', '30000000-0000-0000-0000-0000000000c1', 'E1 but spoils E5', 'published', 5);

set local role authenticated;

-- As mid-c (E2 at 10:00)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select ok(exists (select 1 from public.comments where id = '40000000-0000-0000-0000-000000000001'),
  'mid sees a published E1 comment');
select ok(not exists (select 1 from public.comments where id = '40000000-0000-0000-0000-000000000003'),
  'mid cannot read a published E3 comment (leak test)');
select ok(not exists (select 1 from public.comments where id = '40000000-0000-0000-0000-000000000005'),
  'mid cannot read an E1-thread comment whose boundary was raised to E5');
select ok(not exists (select 1 from public.comments where id = '40000000-0000-0000-0000-000000000004'),
  'mid cannot read someone else''s pending comment');

-- Clients can't insert ids, so rows written as a user are found by their (unique) body.
insert into public.comments (author_id, episode_id, body, spoiler_episode)
values ('00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c2', 'my take', 0);
select is((select spoiler_episode from public.comments where body = 'my take'), 2,
  'a client-sent boundary below the comment''s own episode is raised to it');
select is((select status::text from public.comments where body = 'my take'), 'pending',
  'new comments start pending and the author can see their own');

insert into public.comments (author_id, episode_id, body, scene_seconds, spoiler_edition_id, spoiler_episode, spoiler_seconds)
values ('00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c2', 'tagged later',
        60, '20000000-0000-0000-0000-0000000000c0', 5, 60);
select is((select spoiler_episode from public.comments where body = 'tagged later'), 5,
  'an author can raise the boundary to a later episode');
select ok((select spoiler_seconds is null from public.comments where body = 'tagged later'),
  'a boundary raised past the comment''s episode is whole-episode, not the anchor''s seconds');

select throws_ok(
  $$ insert into public.comments (author_id, episode_id, body, status)
     values ('00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c1', 'x', 'published') $$,
  '42501', null, 'clients cannot set status');
select throws_ok(
  $$ insert into public.comments (author_id, episode_id, parent_id, body)
     values ('00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c3',
             '40000000-0000-0000-0000-000000000003', 'probe') $$,
  '22023', null, 'cannot reply to a comment you cannot see');

-- As done-c (finished E5)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
insert into public.comments (author_id, episode_id, parent_id, body)
values ('00000000-0000-0000-0000-0000000000c2', '30000000-0000-0000-0000-0000000000c1',
        '40000000-0000-0000-0000-000000000005', 'reply');
select is((select spoiler_episode from public.comments where body = 'reply'), 5,
  'a reply inherits its parent''s raised boundary');

update public.comments set spoiler_episode = 1 where id = '40000000-0000-0000-0000-000000000003';
select is((select spoiler_episode from public.comments where id = '40000000-0000-0000-0000-000000000003'), 3,
  'authors cannot lower a boundary');

update public.comments set body = 'E1 chat, edited' where id = '40000000-0000-0000-0000-000000000001';
select is((select status::text from public.comments where id = '40000000-0000-0000-0000-000000000001'), 'pending',
  'an edit sends the comment back to pending');

-- As blocker-c (finished E5, blocked done-c)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select ok(not exists (select 1 from public.comments where id = '40000000-0000-0000-0000-000000000003'),
  'a user who blocked the author does not see their comments');

-- Removed comments stay removed
reset role;
update public.comments set status = 'removed' where id = '40000000-0000-0000-0000-000000000003';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select throws_ok(
  $$ update public.comments set body = 'innocent now' where id = '40000000-0000-0000-0000-000000000003' $$,
  '42501', null, 'authors cannot edit a removed comment back into screening');

-- Deleting an author anonymises their comments instead of failing.
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
-- (Account deletion also blanks the text, so find the rows by author rather than by body.)
select ok(not exists (select 1 from public.comments where author_id = '00000000-0000-0000-0000-0000000000c1'),
  'deleting a user sets their comments'' author to null');

-- Signed out
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.comments where show_id = '10000000-0000-0000-0000-0000000000c0'), 0,
  'signed out sees no episode comments');

select * from finish();
rollback;
