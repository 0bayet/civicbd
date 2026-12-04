begin;

create table public.p3_test_results (test text, passed boolean, detail text);
grant all on public.p3_test_results to anon, authenticated;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p3-a@example.test','{"full_name":"Alice"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p3-b@example.test','{"full_name":"Bob"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p3-c@example.test','{"full_name":"Cara"}',now(),now());

insert into public.reports (user_id, title, description, category, location_text)
values ('00000000-0000-0000-0000-0000000000b2','Bob test report title','Bob description that is long enough to pass','roads','Bob street, Dhaka');

insert into public.reports (user_id, title, description, category, location_text)
select '00000000-0000-0000-0000-0000000000c3','Cara report number ' || g,'Cara description that is long enough to pass','waste','Cara street, Dhaka'
from generate_series(1,20) g;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);

do $$
declare n int; s text; rid uuid;
begin
  begin
    insert into public.reports (title, description, category, location_text, latitude, longitude)
    values ('Alice pothole near school','A deep pothole that is dangerous for children crossing','roads','Road 5, Dhanmondi, Dhaka', 23.75, 90.37)
    returning id, status into rid, s;
    insert into public.p3_test_results values ('R1 user can create own report (status forced to pending)', s = 'pending', 'status=' || s);
  exception when others then
    insert into public.p3_test_results values ('R1 user can create own report (status forced to pending)', false, sqlerrm);
  end;

  begin
    insert into public.reports (title, description, category, location_text, status)
    values ('Alice fake resolved','A fake report trying to set its own status','roads','Road 5, Dhanmondi','resolved');
    insert into public.p3_test_results values ('R2 user cannot set status on insert', false, 'insert allowed');
  exception when others then
    insert into public.p3_test_results values ('R2 user cannot set status on insert', true, sqlerrm);
  end;

  begin
    insert into public.reports (user_id, title, description, category, location_text)
    values ('00000000-0000-0000-0000-0000000000b2','Alice posing as Bob','A report that pretends to be from another user','roads','Road 5, Dhanmondi');
    insert into public.p3_test_results values ('R3 user cannot create report as another user', false, 'insert allowed');
  exception when others then
    insert into public.p3_test_results values ('R3 user cannot create report as another user', true, sqlerrm);
  end;

  select count(*) into n from public.report_status_history where report_id = rid and new_status = 'pending';
  insert into public.p3_test_results values ('R4 first status history entry is recorded automatically', n = 1, 'rows=' || n);

  select count(*) into n from public.reports;
  insert into public.p3_test_results values ('R5 user sees only own reports', n = 1, 'rows=' || n);

  select count(*) into n from public.report_status_history;
  insert into public.p3_test_results values ('R6 user sees only history of own reports', n = 1, 'rows=' || n);

  begin
    update public.reports set status = 'resolved' where id = rid;
    get diagnostics n = row_count;
    insert into public.p3_test_results values ('R7 user cannot change report status', false, 'rows=' || n);
  exception when others then
    insert into public.p3_test_results values ('R7 user cannot change report status', true, sqlerrm);
  end;

  begin
    delete from public.reports where id = rid;
    get diagnostics n = row_count;
    insert into public.p3_test_results values ('R8 user cannot delete reports', false, 'rows=' || n);
  exception when others then
    insert into public.p3_test_results values ('R8 user cannot delete reports', true, sqlerrm);
  end;

  begin
    insert into public.reports (title, description, category, location_text)
    values ('Bad category report','This report uses a category that does not exist','nonsense','Road 5, Dhanmondi');
    insert into public.p3_test_results values ('R9 invalid category is rejected', false, 'insert allowed');
  exception when others then
    insert into public.p3_test_results values ('R9 invalid category is rejected', true, sqlerrm);
  end;

  begin
    insert into public.reports (title, description, category, location_text, latitude, longitude)
    values ('Far away report','This report has coordinates outside Bangladesh','roads','Somewhere far', 51.5, -0.12);
    insert into public.p3_test_results values ('R10 coordinates outside Bangladesh are rejected', false, 'insert allowed');
  exception when others then
    insert into public.p3_test_results values ('R10 coordinates outside Bangladesh are rejected', true, sqlerrm);
  end;

  begin
    insert into public.reports (title, description, category, location_text, image_path)
    values ('Stolen photo path report','This report points at another user''s photo folder','roads','Road 5, Dhanmondi',
            '00000000-0000-0000-0000-0000000000b2/00000000-0000-0000-0000-0000000000f1.jpg');
    insert into public.p3_test_results values ('R11 photo path in another user''s folder is rejected', false, 'insert allowed');
  exception when others then
    insert into public.p3_test_results values ('R11 photo path in another user''s folder is rejected', true, sqlerrm);
  end;

  begin
    insert into storage.objects (bucket_id, name) values ('report-images','00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-0000000000e1.jpg');
    insert into public.p3_test_results values ('S1 user can add a photo to own folder', true, 'allowed');
  exception when others then
    insert into public.p3_test_results values ('S1 user can add a photo to own folder', false, sqlerrm);
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('report-images','00000000-0000-0000-0000-0000000000b2/00000000-0000-0000-0000-0000000000e2.jpg');
    insert into public.p3_test_results values ('S2 user cannot add a photo to another folder', false, 'insert allowed');
  exception when others then
    insert into public.p3_test_results values ('S2 user cannot add a photo to another folder', true, sqlerrm);
  end;
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}',true);
do $$
begin
  begin
    insert into public.reports (title, description, category, location_text)
    values ('Cara twenty first report','This should be blocked by the daily limit','waste','Cara street, Dhaka');
    insert into public.p3_test_results values ('L1 daily limit blocks the 21st report', false, 'insert allowed');
  exception when others then
    insert into public.p3_test_results values ('L1 daily limit blocks the 21st report', sqlerrm like '%Daily report limit%', sqlerrm);
  end;
end $$;

reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.reports limit 1;
    insert into public.p3_test_results values ('A1 visitor (not logged in) cannot read reports', false, 'read allowed');
  exception when others then
    insert into public.p3_test_results values ('A1 visitor (not logged in) cannot read reports', true, sqlerrm);
  end;
end $$;

reset role;
select test, case when passed then 'PASS' else 'FAIL' end as result, detail
from public.p3_test_results order by test;

rollback;
