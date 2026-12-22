begin;

create table public.p10_results (n serial, test text, passed boolean, detail text);
create table public.p10_ids (k text primary key, id uuid);
grant all on public.p10_results, public.p10_ids to anon, authenticated;
grant usage on sequence public.p10_results_n_seq to anon, authenticated;

create function public.t(p_test text, p_ok boolean, p_detail text default '') returns void language sql as
  $$ insert into public.p10_results (test, passed, detail) values (p_test, coalesce(p_ok, false), p_detail) $$;
create function public.t_as(p_uid text) returns void language sql as
  $$ select set_config('request.jwt.claims', case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true) $$;
create function public.t_err(q text) returns text language plpgsql as
  $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
create function public.t_id(p_k text) returns uuid language sql stable as $$ select id from public.p10_ids where k = p_k $$;
create function public.t_ins(p_k text, p_body text, p_parent text default null, p_report text default null, p_image text default null, p_category text default null) returns text language plpgsql as
  $$
  declare v_id uuid;
  begin
    insert into public.community_messages (body, parent_id, report_id, image_path, category)
    values (p_body,
            case when p_parent is null then null else public.t_id(p_parent) end,
            case when p_report is null then null else public.t_id(p_report) end,
            p_image, p_category)
    returning id into v_id;
    insert into public.p10_ids (k, id) values (p_k, v_id) on conflict (k) do update set id = excluded.id;
    return null;
  exception when others then
    return sqlerrm;
  end
  $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000010a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10-a@example.test','{"full_name":"Alice Rahman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000010b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10-b@example.test','{"full_name":"Bob Sarker"}',now(),now()),
 ('00000000-0000-0000-0000-0000000010e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10-admin@example.test','{"full_name":"Admin One"}',now(),now()),
 ('00000000-0000-0000-0000-0000000010f6','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10-bad@example.test','{"full_name":"Fahim Blocked"}',now(),now());
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000010e5';
update public.profiles set is_blocked = true, blocked_reason = 'test block' where id = '00000000-0000-0000-0000-0000000010f6';

insert into public.reports (user_id, title, description, category, location_text, latitude, longitude) values
 ('00000000-0000-0000-0000-0000000010a1','Broken road near Dhanmondi lake','Large potholes make the road unsafe for rickshaws','roads','Dhanmondi 27, Dhaka', 23.7461, 90.3742),
 ('00000000-0000-0000-0000-0000000010a1','Another pothole on Dhanmondi lake road','Potholes on the road beside the lake again','roads','Dhanmondi 27, Dhaka', 23.7463, 90.3744),
 ('00000000-0000-0000-0000-0000000010a1','Pothole by the lake gate','A different pothole next to the lake gate','roads','Dhanmondi 27, Dhaka', 23.7470, 90.3750),
 ('00000000-0000-0000-0000-0000000010b2','Street light out in Mirpur ten','The street light has been dark for a month','streetlight','Mirpur 10, Dhaka', 23.8069, 90.3687),
 ('00000000-0000-0000-0000-0000000010b2','Rejected report about nothing','This one will be rejected by the admin','other','Nowhere in Dhaka', 23.7500, 90.3800);

insert into public.p10_ids (k, id)
select 'r' || row_number() over (order by created_at), id from public.reports where user_id in
 ('00000000-0000-0000-0000-0000000010a1','00000000-0000-0000-0000-0000000010b2');
update public.reports set status = 'rejected' where title = 'Rejected report about nothing';
insert into public.p10_ids (k, id) select 'rej', id from public.reports where title = 'Rejected report about nothing';

insert into public.community_messages (user_id, body) values ('00000000-0000-0000-0000-0000000010f6', 'Written before the block');
insert into public.p10_ids (k, id) select 'old', id from public.community_messages where body = 'Written before the block';
insert into public.report_votes (report_id, user_id) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010b2');
insert into public.report_comments (report_id, user_id, body) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010b2', 'I see this pothole every day');

set local role anon;
select public.t_as(null);
do $$
declare e text; n int;
begin
  select count(*) into n from public.trending_reports(5);
  perform public.t('TR0 the public can call trending_reports', n >= 0, 'rows=' || n);
  e := public.t_err('select public.admin_hotspots()');
  perform public.t('HS0 a visitor cannot open the hotspots', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.community_mute_author(gen_random_uuid())');
  perform public.t('MU0 a visitor cannot mute', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010a1');
do $$
declare e text; n int; r record;
begin
  e := public.t_ins('m1', 'Potholes everywhere near the lake', null, 'r1');
  perform public.t('C1 a message can attach a public report', e is null, coalesce(e, 'ok'));
  select count(*) into n from public.community_feed where id = public.t_id('m1') and report_ref is not null and report_title = 'Broken road near Dhanmondi lake' and report_status = 'pending';
  perform public.t('C2 the feed shows the report card fields', n = 1, 'rows=' || n);
  e := public.t_ins('x', 'Attaching a rejected report', null, 'rej');
  perform public.t('C3 a rejected report cannot be attached', e is not null, coalesce(e, 'allowed'));
  e := public.t_ins('x', 'A reply that attaches a report', 'm1', 'r2');
  perform public.t('C4 a reply cannot attach a report', e is not null, coalesce(e, 'allowed'));
  e := public.t_ins('m2', 'A message with a photo', null, null, '00000000-0000-0000-0000-0000000010a1/11111111-1111-1111-1111-111111111111.jpg');
  perform public.t('I1 a message can carry a photo in my own folder', e is null, coalesce(e, 'ok'));
  e := public.t_ins('x', 'Photo in someone elses folder', null, null, '00000000-0000-0000-0000-0000000010b2/11111111-1111-1111-1111-111111111112.jpg');
  perform public.t('I2 a photo path in another folder is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_ins('x', 'Photo with a bad path', null, null, 'evil.exe');
  perform public.t('I3 a malformed photo path is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_ins('mv', 'A message with a short video', null, null, '00000000-0000-0000-0000-0000000010a1/11111111-1111-1111-1111-111111111115.mp4');
  perform public.t('I6 a message can carry a video', e is null, coalesce(e, 'ok'));
  e := public.t_ins('x', 'A message with a gif', null, null, '00000000-0000-0000-0000-0000000010a1/11111111-1111-1111-1111-111111111116.gif');
  perform public.t('I7 an unsupported media type is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$insert into storage.objects (bucket_id, name, owner) values ('community-images', '00000000-0000-0000-0000-0000000010a1/11111111-1111-1111-1111-111111111111.jpg', auth.uid())$q$);
  perform public.t('I4 I can upload to my own folder', e is null, coalesce(e, 'ok'));
  e := public.t_err($q$insert into storage.objects (bucket_id, name, owner) values ('community-images', '00000000-0000-0000-0000-0000000010b2/11111111-1111-1111-1111-111111111113.jpg', auth.uid())$q$);
  perform public.t('I5 I cannot upload to another folder', e is not null, coalesce(e, 'allowed'));

  e := public.t_err($q$update public.community_messages set body = 'Potholes everywhere near the lake (edited)' where id = public.t_id('m1')$q$);
  select count(*) into n from public.community_feed where id = public.t_id('m1') and edited_at is not null and body like '%(edited)';
  perform public.t('ED1 I can edit my own message and edited_at is set', e is null and n = 1, coalesce(e, 'rows=' || n));
  e := public.t_err($q$update public.community_messages set body = 'Visit www.example.com' where id = public.t_id('m1')$q$);
  perform public.t('ED2 an edit with a link is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$update public.community_messages set pinned = true where id = public.t_id('m1')$q$);
  perform public.t('ED3 pinned cannot be changed', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$update public.community_messages set status = 'hidden' where id = public.t_id('m1')$q$);
  perform public.t('ED4 status cannot be changed', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$update public.community_messages set user_id = '00000000-0000-0000-0000-0000000010b2' where id = public.t_id('m1')$q$);
  perform public.t('ED5 the author cannot be changed', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
select public.t_as(null);
update public.community_messages set created_at = now() - interval '20 minutes' where id = public.t_id('m2');
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010a1');
do $$
declare e text;
begin
  e := public.t_err($q$update public.community_messages set body = 'Too late to edit this one' where id = public.t_id('m2')$q$);
  perform public.t('ED6 editing after 15 minutes is refused', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010b2');
do $$
declare e text; n int;
begin
  e := public.t_err($q$update public.community_messages set body = 'Hacked by Bob' where id = public.t_id('m1')$q$);
  select count(*) into n from public.community_feed where id = public.t_id('m1') and body like 'Hacked%';
  perform public.t('ED7 I cannot edit someone elses message', n = 0, coalesce(e, 'no error, rows=' || n));
  e := public.t_ins('rep1', 'Replying to Alice from Bob', 'm1');
  perform public.t('N0 Bob can reply', e is null, coalesce(e, 'ok'));
  e := public.t_ins('rep2', 'Bob talking to himself', 'rep1');
  perform public.t('N1 replies to replies stay refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_ins('bm', 'Bob own main message');
  e := public.t_ins('bm_rep', 'Bob replying to Bob', 'bm');
  select count(*) into n from public.notifications where kind = 'community';
  perform public.t('N2 Bob sees no community notifications from his own reply', n = 0, 'rows=' || n);

  e := public.t_err('select public.community_mute_author(public.t_id(''bm''))');
  perform public.t('MU1 you cannot mute yourself', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.community_mute_author(public.t_id(''m1''))');
  perform public.t('MU2 I can mute another author', e is null, coalesce(e, 'ok'));
  select count(*) into n from public.community_feed where id = public.t_id('m1') and is_muted_author;
  perform public.t('MU3 the feed marks that author as muted for me', n = 1, 'rows=' || n);
  select count(*) into n from public.community_feed where is_muted_author = false;
  perform public.t('MU4 filtering muted authors out leaves the rest', n >= 1, 'rows=' || n);
  e := public.t_err('select public.community_mute_author(public.t_id(''m1''))');
  perform public.t('MU5 muting twice is harmless', e is null, coalesce(e, 'ok'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010a1');
do $$
declare e text; n int;
begin
  select count(*) into n from public.notifications where kind = 'community' and meta->>'event' = 'reply';
  perform public.t('N3 the author of the parent got a reply notification', n = 1, 'rows=' || n);
  select count(*) into n from public.community_mutes;
  perform public.t('MU6 Alice cannot see Bobs mutes', n = 0, 'rows=' || n);
  select count(*) into n from public.community_feed where id = public.t_id('m1') and not is_muted_author;
  perform public.t('MU7 Alice is not muted from her own point of view', n = 1, 'rows=' || n);
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010b2');
do $$
declare n int;
begin
  n := public.community_unmute_all();
  perform public.t('MU8 unmute all removes my mutes', n = 1, 'removed=' || n);
  select count(*) into n from public.community_feed where is_muted_author;
  perform public.t('MU9 nobody is muted afterwards', n = 0, 'rows=' || n);
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010f6');
do $$
declare e text; n int;
begin
  e := public.t_err($q$update public.community_messages set body = 'Blocked user editing' where id = public.t_id('old')$q$);
  select count(*) into n from public.community_messages where id = public.t_id('old') and body = 'Written before the block';
  perform public.t('B1 a blocked user cannot edit', n = 1, coalesce(e, 'unchanged rows=' || n));
  e := public.t_err('select public.community_mute_author(public.t_id(''m1''))');
  perform public.t('B2 a blocked user cannot mute', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$insert into storage.objects (bucket_id, name, owner) values ('community-images', '00000000-0000-0000-0000-0000000010f6/11111111-1111-1111-1111-111111111114.jpg', auth.uid())$q$);
  perform public.t('B3 a blocked user cannot upload community photos', e is not null, coalesce(e, 'allowed'));
  e := public.t_ins('x', 'Blocked user with a photo', null, null, '00000000-0000-0000-0000-0000000010f6/11111111-1111-1111-1111-111111111114.jpg');
  perform public.t('B4 a blocked user cannot post', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010e5');
do $$
declare e text; n int; j jsonb;
begin
  e := public.t_err('select public.admin_pin_message(public.t_id(''m1''), true)');
  perform public.t('AN1 admin can pin', e is null, coalesce(e, 'ok'));
  e := public.t_err($q$select public.admin_set_message_hidden(public.t_id('rep1'), true, 'Off topic reply here')$q$);
  perform public.t('AN2 admin can hide with a reason', e is null, coalesce(e, 'ok'));
  j := public.admin_hotspots(7, 3);
  perform public.t('HS1 three open roads reports in one district form a hotspot',
    exists (select 1 from jsonb_array_elements(j->'rows') x where x->>'category' = 'roads' and (x->>'reports')::int >= 3), left(j::text, 160));
  j := public.admin_hotspots(7, 4);
  perform public.t('HS2 a higher minimum hides it',
    not exists (select 1 from jsonb_array_elements(j->'rows') x where x->>'category' = 'roads'), left(j::text, 160));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010a1');
do $$
declare n int; e text;
begin
  select count(*) into n from public.notifications where kind = 'community' and meta->>'event' = 'pin';
  perform public.t('AN3 the author was told the message was pinned', n = 1, 'rows=' || n);
  e := public.t_err('select public.admin_hotspots()');
  perform public.t('HS3 a normal user cannot open the hotspots', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010b2');
do $$
declare n int;
begin
  select count(*) into n from public.notifications where kind = 'community' and meta->>'event' = 'hidden' and body like 'Reason:%';
  perform public.t('AN4 the author was told the message was hidden, with the reason', n = 1, 'rows=' || n);
end $$;

reset role;
set local role anon;
select public.t_as(null);
do $$
declare n int; first_id uuid; first_score int;
begin
  select id, score into first_id, first_score from public.trending_reports(5) limit 1;
  perform public.t('TR1 the most active report is first', first_id = public.t_id('r1') and first_score >= 6, 'score=' || coalesce(first_score, -1));
  select count(*) into n from public.trending_reports(50) where id = public.t_id('rej');
  perform public.t('TR2 rejected reports are never trending', n = 0, 'rows=' || n);
  select count(*) into n from public.community_feed where id = public.t_id('m1') and report_ref is not null;
  perform public.t('PUB1 the public sees the attached report on the post', n = 1, 'rows=' || n);
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000010a1');
do $$
declare e text; n int;
begin
  e := public.t_err($q$insert into public.report_photos (report_id, path, position) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222221.jpg', 1)$q$);
  perform public.t('RP1 the owner can add a second photo', e is null, coalesce(e, 'ok'));
  e := public.t_err($q$insert into public.report_photos (report_id, path, position) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222222.jpg', 1)$q$);
  perform public.t('RP2 the same position twice is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$insert into public.report_photos (report_id, path, position) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222223.jpg', 4)$q$);
  perform public.t('RP3 a fourth extra photo is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$insert into public.report_photos (report_id, path, position) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010b2/22222222-2222-2222-2222-222222222224.jpg', 2)$q$);
  perform public.t('RP4 a path in another folder is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$insert into public.report_photos (report_id, path, position) values (public.t_id('r4'), '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222225.jpg', 1)$q$);
  perform public.t('RP5 I cannot add photos to someone elses report', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$insert into public.report_photos (report_id, user_id, path, position) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010b2', '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222226.jpg', 2)$q$);
  perform public.t('RP6 I cannot add a photo as another user', e is not null, coalesce(e, 'allowed'));
  e := public.t_err($q$insert into public.report_photos (report_id, path, position) values (public.t_id('r1'), '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222227.jpg', 2)$q$);
  perform public.t('RP7 a second extra photo fits', e is null, coalesce(e, 'ok'));
end $$;

reset role;
select public.t_as(null);
insert into storage.objects (bucket_id, name) values ('report-images', '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222221.jpg');
insert into storage.objects (bucket_id, name) values ('report-images', '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222299.jpg');
set local role anon;
select public.t_as(null);
do $$
declare n int;
begin
  select count(*) into n from public.report_photos where report_id = public.t_id('r1');
  perform public.t('RP8 the public sees extra photos of a public report', n = 2, 'rows=' || n);
  select count(*) into n from storage.objects where bucket_id = 'report-images' and name like '%2222222222221.jpg' or name = '00000000-0000-0000-0000-0000000010a1/22222222-2222-2222-2222-222222222221.jpg';
  perform public.t('RP9 the public can read the file of an extra photo', n = 1, 'rows=' || n);
  select count(*) into n from storage.objects where bucket_id = 'report-images' and name like '%222222222299.jpg';
  perform public.t('RP10 files that are not attached stay private', n = 0, 'rows=' || n);
end $$;

reset role;
select n, case when passed then 'PASS' else 'FAIL' end as result, test, detail from public.p10_results order by n;
rollback;
