begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
values
 ('b4000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004',
  'e9000000-0000-0000-0000-000000000001','Fixture 1',now()+interval '1 day','UTC','public','published'),
 ('b4000000-0000-0000-0000-000000000005','a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004',
  'e9000000-0000-0000-0000-000000000005','Fixture 5',now()+interval '1 day','UTC','public','published');

set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select throws_ok($$insert into public.creator_pages(user_id,tagline,bio,accent_color,show_id)
select auth.uid(),'Welcome','Weekly parties','#224466',id from public.shows limit 1$$,'42501',null,'ordinary user cannot create branding');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
insert into public.creator_pages(user_id,tagline,bio,accent_color,show_id)
select auth.uid(),'Welcome','Weekly parties','#224466',id from public.shows limit 1;
select throws_ok($$update public.creator_pages set status='published' where user_id=auth.uid()$$,
 '42501',null,'owner cannot self-publish');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select is_empty($$select bio from public.creator_pages where user_id='a0000000-0000-0000-0000-000000000004'$$,'pending hidden');
reset role;
update public.creator_pages set status='quarantined' where user_id='a0000000-0000-0000-0000-000000000004';
set local role authenticated;
select is_empty($$select bio from public.creator_pages where user_id='a0000000-0000-0000-0000-000000000004'$$,'quarantine hidden');
reset role;
update public.creator_pages set status='published' where user_id='a0000000-0000-0000-0000-000000000004';
set local role authenticated;
update public.creator_pages set bio='Forged' where user_id='a0000000-0000-0000-0000-000000000004';
select is((select bio from public.creator_pages where user_id='a0000000-0000-0000-0000-000000000004'),'Weekly parties','published and owner-only edits');
select results_eq($$select id from public.social_events where host_id='a0000000-0000-0000-0000-000000000004'
  and id in ('b4000000-0000-0000-0000-000000000001','b4000000-0000-0000-0000-000000000005')$$,
  $$values ('b4000000-0000-0000-0000-000000000001'::uuid)$$,
  'behind viewer gets only the safe event via social_events');
insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'a0000000-0000-0000-0000-000000000004');
select is_empty($$select bio from public.creator_pages where user_id='a0000000-0000-0000-0000-000000000004'$$,'block hides branding');
select is_empty($$select id from public.social_events where host_id='a0000000-0000-0000-0000-000000000004'$$,'block hides creator events');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
update public.creator_pages set bio='Edited' where user_id=auth.uid();
select is((select status::text from public.creator_pages where user_id=auth.uid()),'pending','edits require fresh review');
select * from finish();
rollback;
