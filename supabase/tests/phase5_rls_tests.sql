begin;

create table public.p5_test_results (test text, passed boolean, detail text);
grant all on public.p5_test_results to anon, authenticated;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p5-admin@example.test','{"full_name":"Ada Admin"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p5-user@example.test','{"full_name":"Uma User"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000f3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p5-other@example.test','{"full_name":"Omar Other"}',now(),now());

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000d1';
insert into public.reports (id, user_id, title, description, category, location_text)
values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000e2','Uma pothole near school','A deep pothole that is dangerous for children','roads','Road 5, Dhanmondi, Dhaka');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}',true);

do $$
declare n int; j jsonb;
begin
  begin
    perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','verified');
    insert into public.p5_test_results values ('A1 normal user cannot change a status', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('A1 normal user cannot change a status', sqlstate = '42501', sqlerrm);
  end;

  select count(*) into n from public.reports where id = '11111111-1111-1111-1111-111111111111';
  insert into public.p5_test_results values ('A2 other user cannot read someone else''s report', n = 0, 'rows=' || n);

  begin
    insert into public.admin_notes (report_id, note) values ('11111111-1111-1111-1111-111111111111','sneaky note');
    insert into public.p5_test_results values ('A3 normal user cannot write admin notes', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('A3 normal user cannot write admin notes', true, sqlerrm);
  end;

  select count(*) into n from public.admin_notes;
  insert into public.p5_test_results values ('A4 normal user cannot read admin notes', n = 0, 'rows=' || n);

  begin
    perform public.admin_insights(30);
    insert into public.p5_test_results values ('A5 normal user cannot read insights', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('A5 normal user cannot read insights', sqlstate = '42501', sqlerrm);
  end;

  begin
    update public.reports set status = 'resolved' where id = '11111111-1111-1111-1111-111111111111';
    insert into public.p5_test_results values ('A6 normal user has no direct UPDATE on reports', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('A6 normal user has no direct UPDATE on reports', true, sqlerrm);
  end;
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}',true);

do $$
begin
  begin
    perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','resolved');
    insert into public.p5_test_results values ('A7 owner cannot resolve their own report', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('A7 owner cannot resolve their own report', sqlstate = '42501', sqlerrm);
  end;
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}',true);

do $$
declare n int; s text; hn text; j jsonb;
begin
  select count(*) into n from public.reports where id = '11111111-1111-1111-1111-111111111111';
  insert into public.p5_test_results values ('B1 admin can read any report', n = 1, 'rows=' || n);

  begin
    perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','rejected');
    insert into public.p5_test_results values ('B2 rejecting without a reason is refused', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('B2 rejecting without a reason is refused', true, sqlerrm);
  end;

  perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','verified','Confirmed with the ward office');
  select status into s from public.reports where id = '11111111-1111-1111-1111-111111111111';
  select note into hn from public.report_status_history
    where report_id = '11111111-1111-1111-1111-111111111111' and new_status = 'verified';
  insert into public.p5_test_results values ('B3 admin can verify; note stored in history', s = 'verified' and hn = 'Confirmed with the ward office', 'status=' || s || ' note=' || coalesce(hn,'null'));

  begin
    perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','verified');
    insert into public.p5_test_results values ('B4 repeating the same status is refused', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('B4 repeating the same status is refused', true, sqlerrm);
  end;

  begin
    perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','in_progress',null,'00000000-0000-0000-0000-0000000000d1/00000000-0000-0000-0000-000000000001.jpg');
    insert into public.p5_test_results values ('B5 resolution photo refused unless resolving', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('B5 resolution photo refused unless resolving', true, sqlerrm);
  end;

  begin
    perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','resolved','Pothole filled and road resurfaced','00000000-0000-0000-0000-0000000000e2/00000000-0000-0000-0000-000000000001.jpg');
    insert into public.p5_test_results values ('B6 resolution photo must be in the admin''s own folder', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('B6 resolution photo must be in the admin''s own folder', true, sqlerrm);
  end;

  perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','resolved','Pothole filled and road resurfaced',
    '00000000-0000-0000-0000-0000000000d1/00000000-0000-0000-0000-000000000002.jpg');
  select count(*) into n from public.reports
    where id = '11111111-1111-1111-1111-111111111111' and status = 'resolved' and after_image_path is not null;
  insert into public.p5_test_results values ('B7 admin can resolve with a resolution photo', n = 1, 'rows=' || n);

  insert into public.admin_notes (report_id, note) values ('11111111-1111-1111-1111-111111111111','Contractor visited on Friday');
  select count(*) into n from public.admin_notes where author_id = '00000000-0000-0000-0000-0000000000d1';
  insert into public.p5_test_results values ('B8 admin can add and read a private note (author filled in)', n = 1, 'rows=' || n);

  begin
    update public.admin_notes set note = 'edited';
    insert into public.p5_test_results values ('B9 notes cannot be edited', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('B9 notes cannot be edited', true, sqlerrm);
  end;

  j := public.admin_insights(30);
  insert into public.p5_test_results values ('B10 insights work for an admin', (j ->> 'total')::int >= 1 and jsonb_array_length(j -> 'daily') = 30, 'total=' || (j ->> 'total'));

  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000f3';
    insert into public.p5_test_results values ('B11 even an admin cannot grant roles through the API', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('B11 even an admin cannot grant roles through the API', true, sqlerrm);
  end;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);

do $$
begin
  begin
    perform public.admin_set_report_status('11111111-1111-1111-1111-111111111111','verified');
    insert into public.p5_test_results values ('C1 anonymous cannot call admin_set_report_status', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('C1 anonymous cannot call admin_set_report_status', true, sqlerrm);
  end;
  begin
    perform public.is_admin();
    insert into public.p5_test_results values ('C2 anonymous cannot call is_admin', false, 'allowed');
  exception when others then
    insert into public.p5_test_results values ('C2 anonymous cannot call is_admin', true, sqlerrm);
  end;
end $$;

reset role;
select * from public.p5_test_results order by test;
rollback;
