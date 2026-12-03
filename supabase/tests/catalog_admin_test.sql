begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
select ok(not has_function_privilege('authenticated', 'public.catalog_write(uuid,jsonb)', 'execute'), 'viewers cannot invoke catalog service RPC');
select ok(not has_function_privilege('anon', 'public.catalog_write(uuid,jsonb)', 'execute'), 'signed-out callers cannot write');
select ok(not has_function_privilege('authenticated', 'public.catalog_approve_creator(uuid,uuid)', 'execute'), 'viewers cannot promote themselves');
select ok(not has_column_privilege('authenticated', 'public.episodes', 'title', 'select'), 'admin listing cannot leak titles through API');
insert into auth.users(id, email) values
 ('90000000-0000-0000-0000-000000000001', 'catalog-admin@example.test'),
 ('90000000-0000-0000-0000-000000000002', 'catalog-user@example.test');
update public.profiles set role = 'admin' where id = '90000000-0000-0000-0000-000000000001';
select throws_ok($$select public.catalog_write('90000000-0000-0000-0000-000000000002', '{"type":"shows","title":"Denied","source":"test"}')$$, 'P0001', 'Not authorized', 'ordinary actor denied even through service entrypoint');
select lives_ok($$select public.catalog_write('90000000-0000-0000-0000-000000000001', '{"type":"shows","id":"91000000-0000-0000-0000-000000000001","slug":"catalog-test","title":"Catalog","kind":"series","source":"test","description":null}')$$, 'admin writes catalog');
select is((select count(*)::int from public.audit_events where target_id = '91000000-0000-0000-0000-000000000001'), 1, 'catalog write audited');
select throws_ok($$select public.catalog_approve_creator('90000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000002')$$, 'P0001', 'Not authorized', 'ordinary actor cannot approve');
select lives_ok($$select public.catalog_approve_creator('90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002')$$, 'admin approves creator');
select is((select count(*)::int from public.audit_events where action = 'catalog.creator.approve' and target_id = '90000000-0000-0000-0000-000000000002'), 1, 'creator approval audited');
select * from finish();
rollback;
