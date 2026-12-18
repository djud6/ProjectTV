begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
select ('b5300000-0000-0000-0000-00000000000'||n)::uuid,
 'a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000004',
 ('e9000000-0000-0000-0000-00000000000'||n)::uuid,'Party',now()+interval '1 day','UTC','public','published'
from generate_series(3,5) as n;

set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select results_eq($$select id from public.watch_with_me$$,
 $$values ('b5300000-0000-0000-0000-000000000003'::uuid)$$,'mid-E3 viewer gets the E3 party only: not E4 yet, no earlier parties');
reset role;
update public.viewer_progress set episode_completed=true where user_id=auth.uid();
set local role authenticated;
select results_eq($$select id from public.watch_with_me$$,
 $$values ('b5300000-0000-0000-0000-000000000004'::uuid)$$,'after E3 only E4 appears, never E5');
reset role;
update public.events set spoiler_episode=5 where id='b5300000-0000-0000-0000-000000000004';
set local role authenticated;
select is_empty($$select id from public.watch_with_me$$,'raised event text boundary hides even a matching episode');
select * from finish();
rollback;
