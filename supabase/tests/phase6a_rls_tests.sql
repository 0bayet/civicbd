begin;

create table public.p6a_results (test text, passed boolean, detail text);
grant all on public.p6a_results to anon, authenticated;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6a-admin@example.test','{"full_name":"Ada Admin"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6a-owner@example.test','{"full_name":"Olga Owner"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6a-uri@example.test','{"full_name":"Uri Usman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6a-una@example.test','{"full_name":"Una Uddin"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p6a-ula@example.test','{"full_name":"Ula Ullah"}',now(),now());

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

insert into public.reports (id, user_id, title, description, category, location_text) values
 ('66666666-6666-6666-6666-666666666601','00000000-0000-0000-0000-0000000000b1','Owner pothole near the market','A deep pothole that is dangerous for children','roads','Road 7, Dhanmondi, Dhaka'),
 ('66666666-6666-6666-6666-666666666602','00000000-0000-0000-0000-0000000000b1','Rejected report about nothing','A report that the administrators will reject','roads','Road 8, Dhanmondi, Dhaka');
update public.reports set status = 'rejected' where id = '66666666-6666-6666-6666-666666666602';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}',true);

do $$
declare n int; j jsonb;
begin
  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666601','Same problem here, please fix it soon');
    insert into public.p6a_results values ('C1 a user can comment on a public report', true, 'ok');
  exception when others then
    insert into public.p6a_results values ('C1 a user can comment on a public report', false, sqlerrm);
  end;

  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666601','Visit www.spam.example for deals');
    insert into public.p6a_results values ('C2 a comment with a link is refused', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('C2 a comment with a link is refused', sqlerrm like '%report_comments_no_links%', sqlerrm);
  end;

  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666601','see HTTPS://example.com now');
    insert into public.p6a_results values ('C3 links are refused in capital letters too', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('C3 links are refused in capital letters too', true, sqlerrm);
  end;

  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666601','x');
    insert into public.p6a_results values ('C4 a one-character comment is refused', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('C4 a one-character comment is refused', true, sqlerrm);
  end;

  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666601', repeat('a', 501));
    insert into public.p6a_results values ('C5 a 501-character comment is refused', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('C5 a 501-character comment is refused', true, sqlerrm);
  end;

  begin
    insert into public.report_comments (report_id, body, status) values ('66666666-6666-6666-6666-666666666601','Trying to choose my own status','hidden');
    insert into public.p6a_results values ('C6 a user cannot choose the comment status', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('C6 a user cannot choose the comment status', true, sqlerrm);
  end;

  begin
    insert into public.report_comments (user_id, report_id, body)
    values ('00000000-0000-0000-0000-0000000000b1','66666666-6666-6666-6666-666666666601','Pretending to be the owner');
    insert into public.p6a_results values ('C7 a user cannot comment as someone else', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('C7 a user cannot comment as someone else', true, sqlerrm);
  end;

  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666602','Commenting on a rejected report');
    insert into public.p6a_results values ('C8 no comments on a rejected report', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('C8 no comments on a rejected report', true, sqlerrm);
  end;

  select count(*) into n from public.public_comments where report_id = '66666666-6666-6666-6666-666666666601' and is_mine and author_name = 'Uri U.';
  insert into public.p6a_results values ('C9 the public view shows a short name and is_mine', n = 1, 'rows=' || n);

  begin
    perform public.flag_comment((select id from public.report_comments limit 1));
    insert into public.p6a_results values ('F1 a user cannot report their own comment', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('F1 a user cannot report their own comment', sqlerrm like '%own comment%', sqlerrm);
  end;

  begin
    perform public.admin_moderate_comment((select id from public.report_comments limit 1), 'delete');
    insert into public.p6a_results values ('M1 a user cannot moderate comments', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('M1 a user cannot moderate comments', sqlstate = '42501', sqlerrm);
  end;

  begin
    perform public.admin_list_comments();
    insert into public.p6a_results values ('M2 a user cannot list comments for moderation', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('M2 a user cannot list comments for moderation', sqlstate = '42501', sqlerrm);
  end;

  begin
    insert into public.comment_flags (comment_id, user_id) select id, '00000000-0000-0000-0000-0000000000c1' from public.report_comments limit 1;
    insert into public.p6a_results values ('F2 a user cannot write flags directly', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('F2 a user cannot write flags directly', true, sqlerrm);
  end;
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}',true);

do $$
declare n int;
begin
  select count(*) into n from public.report_comments;
  insert into public.p6a_results values ('P1 another user cannot read the comments table', n = 0, 'rows=' || n);

  begin
    delete from public.report_comments;
    get diagnostics n = row_count;
    insert into public.p6a_results values ('P2 another user cannot delete someone else''s comment', n = 0, 'deleted=' || n);
  exception when others then
    insert into public.p6a_results values ('P2 another user cannot delete someone else''s comment', true, sqlerrm);
  end;

  insert into public.report_votes (report_id) values ('66666666-6666-6666-6666-666666666601');
  begin
    insert into public.report_votes (report_id) values ('66666666-6666-6666-6666-666666666601');
    insert into public.p6a_results values ('V1 a user can support a report only once', false, 'allowed');
  exception when unique_violation then
    insert into public.p6a_results values ('V1 a user can support a report only once', true, 'duplicate refused');
  end;

  begin
    insert into public.report_votes (report_id) values ('66666666-6666-6666-6666-666666666602');
    insert into public.p6a_results values ('V2 no support for a rejected report', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('V2 no support for a rejected report', true, sqlerrm);
  end;

  begin
    insert into public.report_votes (report_id, user_id) values ('66666666-6666-6666-6666-666666666601', '00000000-0000-0000-0000-0000000000e1');
    insert into public.p6a_results values ('V3 a user cannot support as someone else', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('V3 a user cannot support as someone else', true, sqlerrm);
  end;
end $$;

reset role;
do $$
declare cid uuid; r jsonb; s text; n int;
begin
  select id into cid from public.report_comments where user_id = '00000000-0000-0000-0000-0000000000c1' limit 1;

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}',true);
  set local role authenticated;
  perform public.flag_comment(cid, 'Rude');
  perform public.flag_comment(cid, 'Rude');
  reset role;
  select status into s from public.report_comments where id = cid;
  select count(*) into n from public.comment_flags where comment_id = cid;
  insert into public.p6a_results values ('F3 one person reporting twice counts once and does not hide', s = 'visible' and n = 1, 'status=' || s || ' flags=' || n);

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}',true);
  set local role authenticated;
  perform public.flag_comment(cid, 'Rude');
  reset role;
  select status into s from public.report_comments where id = cid;
  insert into public.p6a_results values ('F4 two different people do not hide it yet', s = 'visible', 'status=' || s);

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}',true);
  set local role authenticated;
  r := public.flag_comment(cid, 'Rude');
  reset role;
  select status into s from public.report_comments where id = cid;
  insert into public.p6a_results values ('F5 three different people hide the comment', s = 'hidden' and (r ->> 'hidden')::boolean, 'status=' || s);

  select count(*) into n from public.public_comments where id = cid;
  insert into public.p6a_results values ('F6 a hidden comment leaves the public view', n = 0, 'rows=' || n);
end $$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);

do $$
declare j jsonb; n int; cid uuid;
begin
  j := public.admin_list_comments('flagged', 25, 0);
  insert into public.p6a_results values ('A1 a hidden comment is not in the flagged list', (j ->> 'total')::int = 0, 'total=' || (j ->> 'total'));

  j := public.admin_list_comments('hidden', 25, 0);
  insert into public.p6a_results values ('A2 the admin sees it under hidden with 3 reports', (j ->> 'total')::int = 1 and ((j -> 'rows') -> 0 ->> 'flag_count')::int = 3, 'total=' || (j ->> 'total'));
  cid := (((j -> 'rows') -> 0) ->> 'id')::uuid;

  begin
    perform public.admin_list_comments('nonsense', 25, 0);
    insert into public.p6a_results values ('A3 an unknown filter is refused', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('A3 an unknown filter is refused', true, sqlerrm);
  end;

  begin
    perform public.admin_moderate_comment(cid, 'hide');
    insert into public.p6a_results values ('A4 hiding an already hidden comment is refused', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('A4 hiding an already hidden comment is refused', true, sqlerrm);
  end;

  begin
    perform public.admin_moderate_comment(cid, 'explode');
    insert into public.p6a_results values ('A5 an unknown action is refused', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('A5 an unknown action is refused', true, sqlerrm);
  end;

  perform public.admin_moderate_comment(cid, 'restore');
  select count(*) into n from public.public_comments where id = cid;
  insert into public.p6a_results values ('A6 restore makes it public again and clears the reports', n = 1 and (select count(*) from public.comment_flags where comment_id = cid) = 0, 'rows=' || n);

  perform public.admin_moderate_comment(cid, 'hide', 'Rude language');
  select count(*) into n from public.report_comments where id = cid and status = 'hidden' and hidden_reason = 'Rude language';
  insert into public.p6a_results values ('A7 an admin can hide with a reason', n = 1, 'rows=' || n);

  perform public.admin_moderate_comment(cid, 'delete', 'Spam');
  select count(*) into n from public.report_comments where id = cid;
  insert into public.p6a_results values ('A8 an admin can delete a comment', n = 0, 'rows=' || n);

  select count(*) into n from public.admin_audit_log where action in ('hide_comment','restore_comment','delete_comment');
  insert into public.p6a_results values ('A9 every moderation action is in the activity log', n = 3, 'rows=' || n);
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}',true);
reset role;
update public.profiles set is_blocked = true, blocked_reason = 'Repeated spam comments' where id = '00000000-0000-0000-0000-0000000000c1';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}',true);

do $$
begin
  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666601','A blocked user commenting');
    insert into public.p6a_results values ('B1 a blocked user cannot comment', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('B1 a blocked user cannot comment', true, sqlerrm);
  end;

  begin
    perform public.flag_comment(gen_random_uuid());
    insert into public.p6a_results values ('B2 a blocked user cannot report comments', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('B2 a blocked user cannot report comments', sqlstate = '42501', sqlerrm);
  end;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);

do $$
declare n int;
begin
  begin
    select count(*) into n from public.public_comments;
    insert into public.p6a_results values ('X1 anonymous can read the public comment view', true, 'rows=' || n);
  exception when others then
    insert into public.p6a_results values ('X1 anonymous can read the public comment view', false, sqlerrm);
  end;

  begin
    perform count(*) from public.report_comments;
    insert into public.p6a_results values ('X2 anonymous cannot read the comments table', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('X2 anonymous cannot read the comments table', true, sqlerrm);
  end;

  begin
    insert into public.report_comments (report_id, body) values ('66666666-6666-6666-6666-666666666601','Anonymous comment');
    insert into public.p6a_results values ('X3 anonymous cannot comment', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('X3 anonymous cannot comment', true, sqlerrm);
  end;

  begin
    perform public.flag_comment(gen_random_uuid());
    insert into public.p6a_results values ('X4 anonymous cannot report a comment', false, 'allowed');
  exception when others then
    insert into public.p6a_results values ('X4 anonymous cannot report a comment', true, sqlerrm);
  end;
end $$;

reset role;
select * from public.p6a_results order by test;
rollback;
