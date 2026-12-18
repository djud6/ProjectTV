begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into public.comments(id,author_id,episode_id,body,status,spoiler_episode)
values ('ad000000-0000-4000-8000-000000000001','a0000000-0000-0000-0000-000000000001',
 'e9000000-0000-0000-0000-000000000005','Review me','quarantined',5);
insert into public.audit_events(action,target_type,target_id,reason)
values ('content.screen_hold','comment','ad000000-0000-4000-8000-000000000001','Later episode');
insert into public.events(id,host_id,author_id,episode_id,title,starts_at,host_time_zone,visibility,status)
values ('ad000000-0000-4000-8000-000000000002','a0000000-0000-0000-0000-000000000004',
 'a0000000-0000-0000-0000-000000000004','e9000000-0000-0000-0000-000000000001',
 'Held event',now()+interval '1 day','UTC','public','quarantined');
insert into public.polls(id,episode_id,show_id,spoiler_episode,author_id,title,status)
values ('ad000000-0000-4000-8000-000000000003','e9000000-0000-0000-0000-000000000001',
 '5e000000-0000-0000-0000-000000000001',1,'a0000000-0000-0000-0000-000000000003','Held poll','quarantined');
insert into public.poll_options(poll_id,show_id,spoiler_episode,label,position,status)
values ('ad000000-0000-4000-8000-000000000003','5e000000-0000-0000-0000-000000000001',1,'Held option',0,'quarantined');
insert into public.creator_pages(user_id,tagline,bio,accent_color,show_id)
values ('a0000000-0000-0000-0000-000000000004','Held tagline','Held bio','#224466','5e000000-0000-0000-0000-000000000001');
update public.creator_pages set status='quarantined' where user_id='a0000000-0000-0000-0000-000000000004';

set local role anon;
select throws_ok($$select public.screened_queue()$$,'42501',null,'anon cannot list');
select throws_ok($$select public.moderation_preview('comment','ad000000-0000-4000-8000-000000000001')$$,'42501',null,'anon cannot preview');
select throws_ok($$select public.moderate_content('comment','ad000000-0000-4000-8000-000000000001','restore','ok')$$,'42501',null,'anon cannot publish');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select throws_ok($$select public.screened_queue()$$,'42501','Unauthorized','viewer cannot list');
select throws_ok($$select public.moderation_preview('comment','ad000000-0000-4000-8000-000000000001')$$,'42501',null,'viewer cannot preview');
select throws_ok($$select public.moderate_content('comment','ad000000-0000-4000-8000-000000000001','restore','ok')$$,'42501',null,'viewer cannot publish');
select is((select count(*) from public.comments where body='Review me'),0::bigint,'held even for eligible viewer');

select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
select ok(exists(select from jsonb_array_elements(public.screened_queue()->'items') x
 where x->>'target_type'=kind and x#>>'{preview,body}' like body || '%'),kind || ' preview')
from (values ('comment','Review me'),('event','Held event'),('poll','Held poll'),
 ('poll_option','Held option'),('creator_page','Held tagline')) f(kind,body);
select is((select count(*) from jsonb_array_elements(public.screened_queue()->'items') x
 where x->>'target_id'='ad000000-0000-4000-8000-000000000002'),1::bigint,'room alias counted once');
select ok(public.screened_queue()->'items' @> '[{"target_type":"comment","reason":"Later episode","code":"S1E5"}]'::jsonb,'reason and code');
select public.moderate_content('comment','ad000000-0000-4000-8000-000000000001','restore','reviewed');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000003',true);
select is((select count(*) from public.comments where body='Review me'),1::bigint,'eligible viewer sees publication');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select is((select count(*) from public.comments where body='Review me'),0::bigint,'behind viewer still locked');

reset role;
select set_config('request.jwt.claim.sub','',true);
insert into public.comments(author_id,episode_id,body,status,spoiler_episode,created_at)
select 'a0000000-0000-0000-0000-000000000001','e9000000-0000-0000-0000-000000000005',
 'Tied row ' || n,'quarantined',5,'2000-01-01' from generate_series(1,51) n;
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000004',true);
with first_page as (select public.screened_queue() as page),
cursor_row as (select page,page->'items'->49 as x from first_page),
pages as (select page,public.screened_queue((x->>'queued_at')::timestamptz,x->>'target_type',(x->>'target_id')::uuid) as next_page from cursor_row)
select ok(jsonb_array_length(page->'items')=50 and (page->>'has_more')::boolean
 and page->'total'=next_page->'total' and (select count(distinct item->>'target_id')
 from jsonb_array_elements((page->'items') || (next_page->'items')) item
 where item#>>'{preview,body}' like 'Tied row %')=51,'keyset preserves ties and total') from pages;
select * from finish();
rollback;
