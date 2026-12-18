-- A1 teen safeguards: minors can't become creators (so can't host public events), and the minor
-- flag isn't client-writable.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email) values
 ('a1800000-0000-4000-8000-000000000001','a18-admin@example.test'),
 ('a1800000-0000-4000-8000-000000000002','a18-teen@example.test'),
 ('a1800000-0000-4000-8000-000000000003','a18-adult@example.test');
update public.profiles set role='admin' where id='a1800000-0000-4000-8000-000000000001';
update public.profiles set minor_until=current_date + 400 where id='a1800000-0000-4000-8000-000000000002';

select throws_ok($$select public.catalog_approve_creator('a1800000-0000-4000-8000-000000000001','a1800000-0000-4000-8000-000000000002')$$,
  'P0001', 'Creators must be adults', 'a minor cannot be approved as a creator');
select lives_ok($$select public.catalog_approve_creator('a1800000-0000-4000-8000-000000000001','a1800000-0000-4000-8000-000000000003')$$,
  'an adult can be approved');
update public.profiles set minor_until=current_date - 1 where id='a1800000-0000-4000-8000-000000000002';
select lives_ok($$select public.catalog_approve_creator('a1800000-0000-4000-8000-000000000001','a1800000-0000-4000-8000-000000000002')$$,
  'once minor_until has passed, approval works');

set local role authenticated;
select set_config('request.jwt.claim.sub','a1800000-0000-4000-8000-000000000003',true);
select throws_ok($$update public.profiles set minor_until=null where id='a1800000-0000-4000-8000-000000000003'$$,
  '42501', null, 'users cannot change their own minor flag');
select throws_ok($$select public.is_minor('a1800000-0000-4000-8000-000000000002')$$, '42501', null, 'clients cannot probe whether someone is a minor');
reset role;
select * from finish();
rollback;
