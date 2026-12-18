-- A5 integration contract: independent of the concurrently-developed comments table.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email) values
 ('a5000000-0000-4000-8000-000000000001','a5-1@example.test'),
 ('a5000000-0000-4000-8000-000000000002','a5-2@example.test'),
 ('a5000000-0000-4000-8000-000000000003','a5-3@example.test'),
 ('a5000000-0000-4000-8000-000000000004','a5-author@example.test'),
 ('a5000000-0000-4000-8000-000000000005','a5-mod@example.test');
update public.profiles set onboarded_at=now() where onboarded_at is null;
update public.profiles set role='moderator' where id='a5000000-0000-4000-8000-000000000005';
insert into public.shows(id,slug,title,source) values('a5000000-0000-4000-8000-000000000010','a5-fixture','Fixture','test');
create table public.a5_fixture (
 id uuid primary key, author_id uuid references public.profiles, show_id uuid references public.shows,
 spoiler_edition_id uuid, spoiler_episode int not null default 0, spoiler_seconds int,
 status public.content_status not null default 'published', body text
);
alter table public.a5_fixture enable row level security;
grant select,insert on public.a5_fixture to authenticated;
create policy fixture_read on public.a5_fixture for select using (
 (status='published' and public.scenelock_visible(show_id,spoiler_edition_id,spoiler_episode,spoiler_seconds)) or author_id=auth.uid() or public.is_moderator());
create policy fixture_insert on public.a5_fixture for insert with check(author_id=auth.uid());
select public.register_moderation_target('a5_fixture','a5_fixture');
insert into public.a5_fixture(id,author_id,show_id,body) values
 ('a5000000-0000-4000-8000-000000000020','a5000000-0000-4000-8000-000000000004','a5000000-0000-4000-8000-000000000010','safe'),
 ('a5000000-0000-4000-8000-000000000021','a5000000-0000-4000-8000-000000000004','a5000000-0000-4000-8000-000000000010','locked');
update public.a5_fixture set spoiler_episode=10 where id='a5000000-0000-4000-8000-000000000021';
set local role authenticated;
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000001',true);
select is((select count(*)::int from public.a5_fixture),1,'behind viewer cannot retrieve locked content');
select throws_ok($$select public.moderation_preview('a5_fixture','a5000000-0000-4000-8000-000000000021')$$,'42501','Unauthorized','preview RPC denies non-moderator');
select throws_ok($$insert into public.reports(target_type,target_id,kind) values('a5_fixture','a5000000-0000-4000-8000-000000000021','spoiler')$$,'P0001','Unavailable target','cannot report locked content through guessed id');
insert into public.reports(target_type,target_id,kind) values('a5_fixture','a5000000-0000-4000-8000-000000000020','spoiler');
select ok(public.hidden_for_viewer('a5_fixture','a5000000-0000-4000-8000-000000000020'),'reporter immediately hidden');
select is((select count(*)::int from public.a5_fixture),0,'reporter cannot SELECT hidden item');
select throws_ok($$select public.moderate_content('a5_fixture','a5000000-0000-4000-8000-000000000020','remove','test')$$,'42501','Unauthorized','non moderator cannot act');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000002',true);
select is((select count(*)::int from public.reports),0,'cannot read other reports');
select is((select count(*)::int from public.a5_fixture),1,'other viewer still sees target');
insert into public.reports(target_type,target_id,kind) values('a5_fixture','a5000000-0000-4000-8000-000000000020','spoiler');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000003',true);
insert into public.reports(target_type,target_id,kind) values('a5_fixture','a5000000-0000-4000-8000-000000000020','spoiler');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000005',true);
select is((select status::text from public.a5_fixture where id='a5000000-0000-4000-8000-000000000020'),'quarantined','three distinct reporters quarantine');
select is((select count(*)::int from public.reports),3,'moderator reads all reports');
select public.moderate_content('a5_fixture','a5000000-0000-4000-8000-000000000020','remove','Removal reason');
select public.moderate_content('a5_fixture','a5000000-0000-4000-8000-000000000020','suspend','Suspension reason',null,null,null,now()+interval '1 day');
select ok(public.is_suspended('a5000000-0000-4000-8000-000000000004'),'suspension helper');
select is((select count(*)::int from public.audit_events where target_type='a5_fixture' and action in ('content.remove','content.suspend')),2,'moderator actions audited');
select is((select count(*)::int from public.reports where status='resolved' and resolution_note='Removal reason'),3,'reports resolved with note');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000004',true);
select throws_ok($$insert into public.a5_fixture(id,author_id,show_id) values('a5000000-0000-4000-8000-000000000022',auth.uid(),'a5000000-0000-4000-8000-000000000010')$$,'42501',null,'suspended author cannot insert');
select lives_ok($$select public.appeal_content('a5_fixture','a5000000-0000-4000-8000-000000000020','Please review')$$,'removed author can appeal');
select throws_ok($$select public.appeal_content('a5_fixture','a5000000-0000-4000-8000-000000000020','Again')$$,'23505',null,'only one appeal');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000002',true);
select throws_ok($$select public.appeal_content('a5_fixture','a5000000-0000-4000-8000-000000000020','Not mine')$$,'42501','Unauthorized','non-author cannot appeal');

-- Block enforcement in both directions through the installed restrictive policy.
reset role;
insert into public.a5_fixture(id,author_id,show_id,body)
select ('a5000000-0000-4000-8001-' || lpad(i::text,12,'0'))::uuid,
'a5000000-0000-4000-8000-000000000004','a5000000-0000-4000-8000-000000000010','safe'
from generate_series(1,11) i;
set local role authenticated;
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000002',true);
insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'a5000000-0000-4000-8000-000000000004');
select is((select count(*)::int from public.a5_fixture),0,'blocker cannot retrieve blocked author content');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000004',true);
select ok(public.is_blocked_between(auth.uid(),'a5000000-0000-4000-8000-000000000002'),'reverse block check');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000002',true);
delete from public.blocks where blocker_id=auth.uid();
-- This reporter already has one report. Nine more reach the hourly cap.
insert into public.reports(target_type,target_id,kind)
select 'a5_fixture',('a5000000-0000-4000-8001-' || lpad(i::text,12,'0'))::uuid,'spam'
from generate_series(1,9) i;
select throws_ok($$insert into public.reports(target_type,target_id,kind) values('a5_fixture','a5000000-0000-4000-8001-000000000010','spam')$$,'P0001','report_rate_limited','eleventh report rejected by database');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000005',true);
select lives_ok($$select public.moderate_content('a5_fixture','a5000000-0000-4000-8000-000000000020','restore','Appeal accepted')$$,'moderator restores');
select lives_ok($$select public.moderate_content('a5_fixture','a5000000-0000-4000-8000-000000000020','reclassify','Show-level correction',0)$$,'moderator reclassifies boundary');
select lives_ok($$select public.moderate_content('a5_fixture','a5000000-0000-4000-8000-000000000020','warn','Please follow the guidelines')$$,'moderator warning');
select is((select count(*)::int from public.audit_events where target_type='a5_fixture' and action in ('content.restore','content.reclassify','content.warn')),3,'restore, reclassification and warning audited');
select is((select status from public.moderation_appeals where target_type='a5_fixture'),'resolved','appeal resolved by moderator');
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000001',true);
select is((select count(*)::int from public.a5_fixture where id='a5000000-0000-4000-8000-000000000020'),0,'restoration preserves reporter hide');


select is((select count(*)::int from public.audit_events),0,'non-moderator cannot read audit log');
insert into public.reports(target_type,target_id,kind) values('profile','a5000000-0000-4000-8000-000000000004','spoiler');
select is((select count(*)::int from public.profiles where id='a5000000-0000-4000-8000-000000000004'),0,'profile report also immediately hides target');
reset role;
update public.profiles set suspended_until=now()-interval '1 second' where id='a5000000-0000-4000-8000-000000000004';
set local role authenticated;
select set_config('request.jwt.claim.sub','a5000000-0000-4000-8000-000000000004',true);
select ok(not public.is_suspended(auth.uid()),'expired suspension no longer applies');
select lives_ok($$insert into public.a5_fixture(id,author_id,show_id) values('a5000000-0000-4000-8000-000000000022',auth.uid(),'a5000000-0000-4000-8000-000000000010')$$,'posting allowed after suspension expires');
select ok(
  (select count(*) from pg_policies where schemaname='public' and tablename='comments'
   and policyname in ('moderation_hides','moderation_suspension','moderation_suspension_update')) = 3,
  'comments are registered with reporter-hide, block and suspension policies');
select * from finish();
rollback;
