-- A7: analytics rows are written by the service role only and never readable through the API.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email) values ('a7000000-0000-4000-8000-000000000001','a7@example.test');
insert into public.analytics_events(name,user_id,props) values ('follow','a7000000-0000-4000-8000-000000000001','{"followeeId":"x"}');

set local role authenticated;
select set_config('request.jwt.claim.sub','a7000000-0000-4000-8000-000000000001',true);
select throws_ok($$select count(*) from public.analytics_events$$, '42501', null, 'users cannot read analytics, even their own');
select throws_ok($$insert into public.analytics_events(name) values ('signup')$$, '42501', null, 'users cannot write analytics directly');
reset role;
set local role anon;
select throws_ok($$select count(*) from public.analytics_events$$, '42501', null, 'anon cannot read analytics');
reset role;

select throws_ok($$insert into public.analytics_events(name) values ('page_view')$$, '23514', null, 'only known event names');
select throws_ok($$insert into public.analytics_events(name,props) values ('signup','[1]')$$, '23514', null, 'props must be an object');
delete from auth.users where id='a7000000-0000-4000-8000-000000000001';
select is((select user_id from public.analytics_events where name='follow'), null, 'account deletion keeps the count but drops the user');
select * from finish();
rollback;
