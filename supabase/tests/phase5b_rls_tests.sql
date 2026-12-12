begin;

create table public.p5b_results (n serial, test text, passed boolean, detail text);
create table public.p5b_ids (k text primary key, id uuid);
grant all on public.p5b_results, public.p5b_ids to anon, authenticated;
grant usage on sequence public.p5b_results_n_seq to anon, authenticated;

create function public.t(p_test text, p_ok boolean, p_detail text default '') returns void language sql as
  $$ insert into public.p5b_results (test, passed, detail) values (p_test, coalesce(p_ok, false), p_detail) $$;
create function public.t_as(p_uid text) returns void language sql as
  $$ select set_config('request.jwt.claims', case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true) $$;
create function public.t_err(q text) returns text language plpgsql as
  $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
create function public.t_id(p_k text) returns uuid language sql stable as $$ select id from public.p5b_ids where k = p_k $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p5b-a@example.test','{"full_name":"Alice Rahman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p5b-b@example.test','{"full_name":"Bob Sarker"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p5b-admin@example.test','{"full_name":"Admin One"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000f6','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p5b-admin2@example.test','{"full_name":"Admin Two"}',now(),now());
update public.profiles set role = 'admin' where id in ('00000000-0000-0000-0000-0000000000e5','00000000-0000-0000-0000-0000000000f6');

insert into public.reports (user_id, title, description, category, location_text, image_path) values
 ('00000000-0000-0000-0000-0000000000a1','Alice report one title','Alice report one description long enough here','roads','Road 1, Dhaka','00000000-0000-0000-0000-0000000000a1/11111111-1111-1111-1111-111111111111.jpg'),
 ('00000000-0000-0000-0000-0000000000a1','Alice report two title','Alice report two description long enough here','waste','Road 2, Dhaka',null),
 ('00000000-0000-0000-0000-0000000000a1','Alice report three title','Alice report three description long enough','drainage','Road 3, Dhaka',null),
 ('00000000-0000-0000-0000-0000000000a1','Alice report four title','Alice report four description long enough here','water','Road 4, Dhaka',null),
 ('00000000-0000-0000-0000-0000000000b2','Bob report one title','Bob report one description long enough here','other','Road 5, Dhaka',null);

insert into public.p5b_ids select k, id from (values
  ('r1', (select id from public.reports where title = 'Alice report one title')),
  ('r2', (select id from public.reports where title = 'Alice report two title')),
  ('r3', (select id from public.reports where title = 'Alice report three title')),
  ('r4', (select id from public.reports where title = 'Alice report four title')),
  ('rb', (select id from public.reports where title = 'Bob report one title'))
) v(k, id);

update public.reports set status = 'resolved', resolution_note = 'Fixed by the city team', after_image_path = '00000000-0000-0000-0000-0000000000e5/22222222-2222-2222-2222-222222222222.jpg' where id = public.t_id('r4');

set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000a1');
do $$
declare e text; n int;
begin
  e := public.t_err('select public.admin_list_users()');
  perform public.t('U1 a normal user cannot list users', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_blocked(''00000000-0000-0000-0000-0000000000b2'', true, ''no reason really'')');
  perform public.t('U2 a normal user cannot block anyone', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_role(''00000000-0000-0000-0000-0000000000b2'', ''admin'')');
  perform public.t('U3 a normal user cannot change a role', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_delete_report(public.t_id(''rb''), ''not allowed to do this'')');
  perform public.t('U4 a normal user cannot delete a report', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_update_report(public.t_id(''r1''), ''A new title for it'', ''A new description long enough'', ''roads'', ''Somewhere new'')');
  perform public.t('U5 a normal user cannot edit a report through the admin function', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_remove_photo(public.t_id(''r1''), ''before'')');
  perform public.t('U6 a normal user cannot remove a photo', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_bulk_set_status(array[public.t_id(''r2'')], ''verified'', null)');
  perform public.t('U7 a normal user cannot bulk change statuses', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('delete from public.reports where id = public.t_id(''r1'')');
  perform public.t('U8 a normal user cannot delete a report directly', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('update public.profiles set role = ''admin'' where id = auth.uid()');
  perform public.t('U9 a normal user cannot promote themselves', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('update public.profiles set is_blocked = false where id = auth.uid()');
  perform public.t('U10 a normal user cannot change block fields', e is not null, coalesce(e, 'allowed'));
  select count(*) into n from public.admin_audit_log;
  perform public.t('U11 a normal user reads no audit log', n = 0, 'rows=' || n);
  select count(*) into n from public.profiles where email is not null;
  perform public.t('U12 a normal user sees only their own profile and email', n = 1, 'rows=' || n);
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000e5');
do $$
declare e text; n int; j jsonb;
begin
  j := public.admin_list_users();
  perform public.t('L1 the admin lists all 4 users with counts', (j->>'total')::int = 4 and (j->'summary'->>'admins')::int = 2, left(j::text, 100));
  j := public.admin_list_users('alice');
  perform public.t('L2 search by name works', (j->>'total')::int = 1, left(j::text, 80));
  j := public.admin_list_users('p5b-b@example');
  perform public.t('L3 search by email works', (j->>'total')::int = 1, left(j::text, 80));
  j := public.admin_list_users('%');
  perform public.t('L4 a % in the search is not a wildcard', (j->>'total')::int = 0, left(j::text, 80));
  j := public.admin_list_users(null, 'admins');
  perform public.t('L5 the admins filter works', (j->>'total')::int = 2, left(j::text, 80));
  e := public.t_err('select public.admin_list_users(null, ''bogus'')');
  perform public.t('L6 an unknown filter is refused', e is not null, coalesce(e, 'allowed'));
  select (public.admin_list_users()->'rows'->0->>'report_count')::int into n;
  perform public.t('L7 report counts are included', n is not null, 'n=' || coalesce(n::text, 'null'));

  e := public.t_err('select public.admin_set_user_blocked(''00000000-0000-0000-0000-0000000000a1'', true, null)');
  perform public.t('B1 blocking needs a reason', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_blocked(''00000000-0000-0000-0000-0000000000e5'', true, ''blocking myself now'')');
  perform public.t('B2 an admin cannot block themselves', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_blocked(''00000000-0000-0000-0000-0000000000f6'', true, ''blocking another admin'')');
  perform public.t('B3 an admin cannot block another admin', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_blocked(''00000000-0000-0000-0000-000000000999'', true, ''nobody has this id'')');
  perform public.t('B4 an unknown user is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_blocked(''00000000-0000-0000-0000-0000000000a1'', true, ''Spam reports about nothing'')');
  perform public.t('B5 the admin can block a user with a reason', e is null, coalesce(e, 'ok'));
  j := public.admin_list_users(null, 'blocked');
  perform public.t('B6 the blocked filter shows the user and the reason', (j->>'total')::int = 1 and j->'rows'->0->>'blocked_reason' = 'Spam reports about nothing', left(j::text, 120));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000a1');
do $$
declare e text; n int;
begin
  e := public.t_err('insert into public.reports (title, description, category, location_text) values (''Blocked user report'', ''A report written by a blocked user'', ''roads'', ''Road 9, Dhaka'')');
  perform public.t('B7 a blocked user cannot create a report', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into storage.objects (bucket_id, name) values (''report-images'', ''00000000-0000-0000-0000-0000000000a1/44444444-4444-4444-4444-444444444444.jpg'')');
  perform public.t('B8 a blocked user cannot upload a photo', e is not null, coalesce(e, 'allowed'));
  select count(*) into n from public.reports;
  perform public.t('B9 a blocked user can still read their own reports', n = 4, 'rows=' || n);
  select count(*) into n from public.profiles where is_blocked and id = auth.uid();
  perform public.t('B10 a blocked user can see their own block status', n = 1, 'rows=' || n);
end $$;

reset role;
update public.reports set status = 'verified' where id = public.t_id('rb');
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000a1');
do $$
declare e text;
begin
  e := public.t_err('insert into public.report_votes (report_id) values (public.t_id(''rb''))');
  perform public.t('B11 a blocked user cannot support a report', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000e5');
do $$
declare e text; n int;
begin
  e := public.t_err('select public.admin_set_user_blocked(''00000000-0000-0000-0000-0000000000a1'', false)');
  perform public.t('B12 the admin can unblock', e is null, coalesce(e, 'ok'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000a1');
do $$
declare e text;
begin
  e := public.t_err('insert into public.reports (title, description, category, location_text) values (''Unblocked user report'', ''A report written after unblocking'', ''roads'', ''Road 9, Dhaka'')');
  perform public.t('B13 an unblocked user can report again', e is null, coalesce(e, 'ok'));
  e := public.t_err('insert into public.report_votes (report_id) values (public.t_id(''rb''))');
  perform public.t('B14 an unblocked user can support again', e is null, coalesce(e, 'ok'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000e5');
do $$
declare e text; n int; r text;
begin
  e := public.t_err('select public.admin_set_user_role(''00000000-0000-0000-0000-0000000000e5'', ''user'')');
  perform public.t('R1 an admin cannot change their own role', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_role(''00000000-0000-0000-0000-0000000000b2'', ''superuser'')');
  perform public.t('R2 an unknown role is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_role(''00000000-0000-0000-0000-0000000000b2'', ''user'')');
  perform public.t('R3 setting the same role is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('update public.profiles set role = ''admin'' where id = ''00000000-0000-0000-0000-0000000000b2''');
  perform public.t('R4 even an admin cannot change roles with a plain update', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_user_role(''00000000-0000-0000-0000-0000000000b2'', ''admin'')');
  perform public.t('R5 the admin can promote a user', e is null, coalesce(e, 'ok'));
  select role into r from public.profiles where id = '00000000-0000-0000-0000-0000000000b2';
  perform public.t('R6 the role really changed', r = 'admin', coalesce(r, 'null'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000b2');
do $$
declare e text;
begin
  perform public.t('R7 the new admin is recognised by the database', public.is_admin(), '');
  e := public.t_err('select public.admin_set_user_role(''00000000-0000-0000-0000-0000000000e5'', ''user'')');
  perform public.t('R8 the new admin can change roles of others', e is null, coalesce(e, 'ok'));
end $$;

reset role;
select public.t_as(null);
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000e5';
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000e5');
do $$
declare e text; n int; j jsonb; t text; cnt int;
begin
  e := public.t_err('select public.admin_set_user_role(''00000000-0000-0000-0000-0000000000b2'', ''user'')');
  perform public.t('R9 the admin can demote again', e is null, coalesce(e, 'ok'));

  e := public.t_err('select public.admin_update_report(public.t_id(''r2''), ''Short'', ''A new description long enough'', ''waste'', ''Road 2, Dhaka'')');
  perform public.t('E1 a title that is too short is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_update_report(public.t_id(''r2''), ''A proper new title'', ''A new description long enough'', ''bogus'', ''Road 2, Dhaka'')');
  perform public.t('E2 an unknown category is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_update_report(public.t_id(''r2''), ''Alice report two title'', ''Alice report two description long enough here'', ''waste'', ''Road 2, Dhaka'')');
  perform public.t('E3 saving without changes is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_update_report(public.t_id(''r2''), ''A proper new title'', ''A new description long enough'', ''roads'', ''Road 22, Dhaka'')');
  select title into t from public.reports where id = public.t_id('r2');
  perform public.t('E4 the admin can edit a report', e is null and t = 'A proper new title', coalesce(e, t));
  select count(*) into cnt from public.admin_audit_log where action = 'edit_report';
  perform public.t('E5 the edit is in the audit log', cnt = 1, 'rows=' || cnt);

  e := public.t_err('select public.admin_remove_photo(public.t_id(''r2''), ''before'')');
  perform public.t('P1 removing a photo that does not exist is refused', e is not null, coalesce(e, 'allowed'));
  t := public.admin_remove_photo(public.t_id('r1'), 'before');
  perform public.t('P2 removing the before photo returns its path', t like '%11111111-1111%', coalesce(t, 'null'));
  select count(*) into cnt from public.reports where id = public.t_id('r1') and image_path is null;
  perform public.t('P3 the photo is gone from the report', cnt = 1, 'rows=' || cnt);
  e := public.t_err('select public.admin_remove_photo(public.t_id(''r4''), ''after'')');
  perform public.t('P4a the after photo of a resolved report cannot be removed', e like '%out of Resolved%', coalesce(e, 'allowed'));
  perform public.admin_set_report_status(public.t_id('r4'), 'in_progress', 'Needs more work on site');
  t := public.admin_remove_photo(public.t_id('r4'), 'after');
  perform public.t('P4 removing the after photo works once the report is not resolved', t like '%22222222-2222%', coalesce(t, 'null'));
  e := public.t_err('select public.admin_remove_photo(public.t_id(''r1''), ''sideways'')');
  perform public.t('P5 an unknown photo kind is refused', e is not null, coalesce(e, 'allowed'));

  e := public.t_err('select public.admin_bulk_set_status(array[]::uuid[], ''verified'', null)');
  perform public.t('K1 bulk with nothing selected is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_bulk_set_status((select array_agg(gen_random_uuid()) from generate_series(1, 51)), ''verified'', null)');
  perform public.t('K2 bulk of more than 50 is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_bulk_set_status(array[public.t_id(''r2''), public.t_id(''r3'')], ''rejected'', null)');
  perform public.t('K3 bulk reject without a reason is refused', e is not null, coalesce(e, 'allowed'));
  select count(*) into cnt from public.reports where status = 'pending' and id in (public.t_id('r2'), public.t_id('r3'));
  perform public.t('K4 a refused bulk change changes nothing', cnt = 2, 'pending=' || cnt);
  j := public.admin_bulk_set_status(array[public.t_id('r2'), public.t_id('r3'), public.t_id('r2')], 'verified', 'Checked on site');
  perform public.t('K5 bulk verify changes each report once', (j->>'changed')::int = 2, j::text);
  j := public.admin_bulk_set_status(array[public.t_id('r2'), public.t_id('r3')], 'verified', null);
  perform public.t('K6 reports that already have the status are skipped', (j->>'skipped')::int = 2 and (j->>'changed')::int = 0, j::text);
  select count(*) into cnt from public.report_status_history where new_status = 'verified' and note = 'Checked on site';
  perform public.t('K7 the bulk note is stored in each history', cnt = 2, 'rows=' || cnt);
  select count(*) into cnt from public.admin_audit_log where action = 'status_change';
  perform public.t('K8 status changes by admins are in the audit log', cnt >= 2, 'rows=' || cnt);

  e := public.t_err('select public.admin_delete_report(public.t_id(''r3''), ''no'')');
  perform public.t('D1 deleting needs a reason', e is not null, coalesce(e, 'allowed'));
  j := public.admin_delete_report(public.t_id('r3'), 'Duplicate of another report');
  select count(*) into cnt from public.reports where id = public.t_id('r3');
  perform public.t('D2 the admin can delete a report', cnt = 0, j::text);
  select count(*) into cnt from public.report_status_history where report_id = public.t_id('r3');
  perform public.t('D3 its history is removed with it', cnt = 0, 'rows=' || cnt);
  select count(*) into cnt from public.admin_audit_log where action = 'delete_report' and summary like '%Duplicate of another report%';
  perform public.t('D4 the deletion and its reason stay in the audit log', cnt = 1, 'rows=' || cnt);
  e := public.t_err('select public.admin_delete_report(public.t_id(''r3''), ''Deleting it twice now'')');
  perform public.t('D5 deleting a missing report is refused', e is not null, coalesce(e, 'allowed'));
  select count(*) into cnt from public.admin_audit_log;
  perform public.t('D6 the admin can read the audit log', cnt >= 5, 'rows=' || cnt);
end $$;

reset role;
update auth.users set email = 'p5b-a-new@example.test' where id = '00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000e5');
do $$
declare j jsonb;
begin
  j := public.admin_list_users('p5b-a-new');
  perform public.t('M1 an email change is copied to the profile', (j->>'total')::int = 1, left(j::text, 80));
end $$;

reset role;
select n, case when passed then 'PASS' else 'FAIL' end as result, test, detail from public.p5b_results order by n;
rollback;
