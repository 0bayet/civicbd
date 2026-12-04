begin;

create table public.p6b_results (test text, passed boolean, detail text);
grant all on public.p6b_results to anon, authenticated;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6b-admin@example.test','{"full_name":"Ada Admin"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6b-owner@example.test','{"full_name":"Olga Owner"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6b-uri@example.test','{"full_name":"Uri Usman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6b-una@example.test','{"full_name":"Una Uddin"}',now(),now());

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a2';

insert into public.reports (id, user_id, title, description, category, location_text) values
 ('66666666-6666-6666-6666-666666666611','00000000-0000-0000-0000-0000000000b2','Owner pothole near the market','A deep pothole that is dangerous for children','roads','Road 7, Dhanmondi, Dhaka');

do $$
declare n int;
begin
  select count(*) into n from public.notifications;
  insert into public.p6b_results values ('T1 creating a report sends no notification', n = 0, 'rows=' || n);
end $$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}',true);

do $$
begin
  perform public.admin_set_report_status('66666666-6666-6666-6666-666666666611','verified','Confirmed with the ward office');
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);

do $$
declare n int; t text; b text; m jsonb; rid uuid;
begin
  select count(*) into n from public.notifications where kind = 'status';
  insert into public.p6b_results values ('S1 the owner is told when an admin changes the status', n = 1, 'rows=' || n);

  select title, body, meta, report_id into t, b, m, rid from public.notifications where kind = 'status' limit 1;
  insert into public.p6b_results values ('S2 the notification carries status, number, note and report', (m ->> 'status') = 'verified' and (m ->> 'ref_no') is not null and b = 'Confirmed with the ward office' and rid = '66666666-6666-6666-6666-666666666611', t);

  update public.notifications set read_at = now() where kind = 'status';
  select count(*) into n from public.notifications where read_at is not null;
  insert into public.p6b_results values ('R1 the owner can mark a notification as read', n = 1, 'rows=' || n);

  begin
    update public.notifications set title = 'Changed by me';
    insert into public.p6b_results values ('R2 the owner cannot edit the text', false, 'allowed');
  exception when others then
    insert into public.p6b_results values ('R2 the owner cannot edit the text', true, sqlerrm);
  end;

  begin
    update public.notifications set user_id = '00000000-0000-0000-0000-0000000000c2';
    insert into public.p6b_results values ('R3 the owner cannot hand a notification to someone else', false, 'allowed');
  exception when others then
    insert into public.p6b_results values ('R3 the owner cannot hand a notification to someone else', true, sqlerrm);
  end;

  begin
    insert into public.notifications (user_id, kind, title) values ('00000000-0000-0000-0000-0000000000b2','status','Fake news');
    insert into public.p6b_results values ('R4 nobody can create a notification from the API', false, 'allowed');
  exception when others then
    insert into public.p6b_results values ('R4 nobody can create a notification from the API', true, sqlerrm);
  end;

  begin
    perform public.add_notification('00000000-0000-0000-0000-0000000000b2', null, 'status', 'Fake', null, '{}'::jsonb);
    insert into public.p6b_results values ('R5 add_notification cannot be called from the API', false, 'allowed');
  exception when others then
    insert into public.p6b_results values ('R5 add_notification cannot be called from the API', true, sqlerrm);
  end;

  insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666611','The owner commenting on their own report');
  select count(*) into n from public.notifications where kind = 'comment';
  insert into public.p6b_results values ('C1 commenting on your own report sends nothing', n = 0, 'rows=' || n);
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}',true);

do $$
declare n int;
begin
  select count(*) into n from public.notifications;
  insert into public.p6b_results values ('P1 another user sees none of the owner''s notifications', n = 0, 'rows=' || n);

  begin
    update public.notifications set read_at = now();
    get diagnostics n = row_count;
    insert into public.p6b_results values ('P2 another user cannot mark them read', n = 0, 'updated=' || n);
  exception when others then
    insert into public.p6b_results values ('P2 another user cannot mark them read', true, sqlerrm);
  end;

  begin
    delete from public.notifications;
    get diagnostics n = row_count;
    insert into public.p6b_results values ('P3 another user cannot delete them', n = 0, 'deleted=' || n);
  exception when others then
    insert into public.p6b_results values ('P3 another user cannot delete them', true, sqlerrm);
  end;

  insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666611','Same problem here, please fix it soon');
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);

do $$
declare n int; m jsonb;
begin
  select count(*) into n from public.notifications where kind = 'comment';
  insert into public.p6b_results values ('C2 the owner is told about a comment from someone else', n = 1, 'rows=' || n);

  select count(*) into n from public.notifications where read_at is null;
  insert into public.p6b_results values ('C3 unread notifications can be counted', n = 1, 'unread=' || n);

  delete from public.notifications where kind = 'comment';
  select count(*) into n from public.notifications where kind = 'comment';
  insert into public.p6b_results values ('D1 the owner can delete their own notification', n = 0, 'rows=' || n);
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}',true);

do $$
begin
  perform public.admin_set_report_status('66666666-6666-6666-6666-666666666611','in_progress');
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);

do $$
declare n int; b text;
begin
  select count(*) into n from public.notifications where kind = 'status' and meta ->> 'status' = 'in_progress';
  select body into b from public.notifications where kind = 'status' and meta ->> 'status' = 'in_progress';
  insert into public.p6b_results values ('S3 a change without a message still notifies, with an empty body', n = 1 and b is null, 'rows=' || n);
end $$;

reset role;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}',true);
set local role authenticated;

do $$
begin
  perform public.admin_set_user_blocked('00000000-0000-0000-0000-0000000000c2', true, 'Repeated spam comments');
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}',true);

do $$
declare n int; b text; m jsonb;
begin
  select count(*) into n from public.notifications where kind = 'account';
  select body, meta into b, m from public.notifications where kind = 'account' limit 1;
  insert into public.p6b_results values ('B1 a blocked user is told why', n = 1 and b = 'Repeated spam comments' and (m ->> 'blocked')::boolean, 'rows=' || n);
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}',true);

do $$
begin
  perform public.admin_set_user_blocked('00000000-0000-0000-0000-0000000000c2', false);
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}',true);

do $$
declare n int;
begin
  select count(*) into n from public.notifications where kind = 'account' and not coalesce((meta ->> 'blocked')::boolean, true);
  insert into public.p6b_results values ('B2 unblocking sends a restored notice', n = 1, 'rows=' || n);
end $$;

reset role;
do $$
declare i int; n int;
begin
  for i in 1..105 loop
    perform public.add_notification('00000000-0000-0000-0000-0000000000d2', null, 'account', 'Filler ' || i, null, '{}'::jsonb);
  end loop;
  select count(*) into n from public.notifications where user_id = '00000000-0000-0000-0000-0000000000d2';
  insert into public.p6b_results values ('K1 only the newest 100 notifications are kept', n = 100, 'rows=' || n);
end $$;

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);

do $$
begin
  begin
    perform count(*) from public.notifications;
    insert into public.p6b_results values ('X1 anonymous cannot read notifications', false, 'allowed');
  exception when others then
    insert into public.p6b_results values ('X1 anonymous cannot read notifications', true, sqlerrm);
  end;
end $$;

reset role;
select * from public.p6b_results order by test;
rollback;
