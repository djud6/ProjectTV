begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
select id,auth.uid(),auth.uid(),'e9000000-0000-0000-0000-000000000001','Party',starts,'UTC','public','published'
from (values
 ('b5100000-0000-0000-0000-000000000001'::uuid,now()-interval '1 day'),
 ('b5100000-0000-0000-0000-000000000002'::uuid,now()+interval '1 day')
) fixtures(id,starts);

set local role authenticated;
select public.join_room('b5100000-0000-0000-0000-000000000001');
select public.accept_room_position('b5100000-0000-0000-0000-000000000001',1,0,null);
insert into public.chat_messages(event_id,body) values ('b5100000-0000-0000-0000-000000000001','Remove me');
select public.room_host_action('b5100000-0000-0000-0000-000000000001','close');
reset role;

insert into public.polls(id,event_id,show_id,spoiler_episode,author_id,title)
values ('b5200000-0000-0000-0000-000000000001','b5100000-0000-0000-0000-000000000001',
 '5e000000-0000-0000-0000-000000000001',1,auth.uid(),'Question');
insert into public.poll_options(poll_id,spoiler_episode,label,position)
values ('b5200000-0000-0000-0000-000000000001',1,'Yes',1);

select lives_ok($$delete from auth.users where id='a0000000-0000-0000-0000-000000000003'$$,'delete host account');
select is_empty($$select 1 from public.profiles where id='a0000000-0000-0000-0000-000000000003'$$,'profile removed');
select results_eq($$select event_status from public.events where host_id is null and author_id is null
 and id in ('b5100000-0000-0000-0000-000000000001','b5100000-0000-0000-0000-000000000002') order by id$$,
 $$values ('ended'),('cancelled')$$,'past event survives and future event is cancelled without a host');
select is_empty($$select 1 from public.chat_messages where event_id='b5100000-0000-0000-0000-000000000001'$$,'chat deleted');
select is_empty($$select 1 from public.room_participants where user_id='a0000000-0000-0000-0000-000000000003'$$,'membership removed');
select is((select count(*) from public.polls p join public.poll_options o on o.poll_id=p.id
 where p.id='b5200000-0000-0000-0000-000000000001' and p.author_id is null and o.author_id is null),
 1::bigint,'poll and option survive anonymously');

set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select is((select title from public.events where id='b5100000-0000-0000-0000-000000000002'),'Party','cancelled event remains visible');
update public.events set title='Changed',status='pending'
 where id='b5100000-0000-0000-0000-000000000002';
select is((select title from public.events where id='b5100000-0000-0000-0000-000000000002'),'Party','viewer cannot edit hostless event');
select * from finish();
rollback;
