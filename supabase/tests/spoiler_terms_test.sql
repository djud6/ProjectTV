-- A4: spoiler terms are moderator-only (the list itself is a spoiler).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email) values
 ('a4000000-0000-4000-8000-000000000001','a4-user@example.test'),
 ('a4000000-0000-4000-8000-000000000002','a4-mod@example.test');
update public.profiles set onboarded_at=now() where onboarded_at is null;
update public.profiles set role='moderator' where id='a4000000-0000-4000-8000-000000000002';
insert into public.shows(id,slug,title,source) values('a4000000-0000-4000-8000-000000000010','a4-fixture','Fixture','test');

set local role authenticated;
select set_config('request.jwt.claim.sub','a4000000-0000-4000-8000-000000000002',true);
select lives_ok($$insert into public.spoiler_terms(show_id,safe_from_order,term) values('a4000000-0000-4000-8000-000000000010',5,'  Ruby ')$$, 'moderator adds a term');
select is((select term from public.spoiler_terms where show_id='a4000000-0000-4000-8000-000000000010'), 'Ruby', 'term is trimmed');
select is((select created_by from public.spoiler_terms where term='Ruby'), 'a4000000-0000-4000-8000-000000000002'::uuid, 'creator is stamped from the session');

select set_config('request.jwt.claim.sub','a4000000-0000-4000-8000-000000000001',true);
select is_empty($$select term from public.spoiler_terms$$, 'ordinary users cannot read spoiler terms');
select throws_ok($$insert into public.spoiler_terms(show_id,safe_from_order,term) values('a4000000-0000-4000-8000-000000000010',2,'Jess')$$, '42501', null, 'ordinary users cannot add terms');
delete from public.spoiler_terms;
reset role;
select is((select count(*)::int from public.spoiler_terms), 1, 'ordinary users cannot delete terms');
set local role anon;
select throws_ok($$select term from public.spoiler_terms$$, '42501', null, 'anon cannot read terms');
reset role;
select * from finish();
rollback;
