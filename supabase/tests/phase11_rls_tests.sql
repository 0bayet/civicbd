begin;
create table public.p11_results (n serial, test text, passed boolean, detail text);
create table public.p11_msgs (id uuid, body text);
grant all on public.p11_results, public.p11_msgs to anon, authenticated;
grant usage on sequence public.p11_results_n_seq to anon, authenticated;
create function public.t(p_test text, p_ok boolean, p_detail text default '') returns void language sql as
  $$ insert into public.p11_results (test, passed, detail) values (p_test, coalesce(p_ok, false), p_detail) $$;
create function public.t_as(p_uid text) returns void language sql as
  $$ select set_config('request.jwt.claims', case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true) $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000011a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11-a@example.test','{"full_name":"Alice Rahman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000011b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11-b@example.test','{"full_name":"Bob Sarker"}',now(),now()),
 ('00000000-0000-0000-0000-0000000011c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11-c@example.test','{"full_name":"Carol Newcomer"}',now(),now()),
 ('00000000-0000-0000-0000-0000000011e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11-admin@example.test','{"full_name":"Admin One"}',now(),now());
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000011e5';

insert into public.reports (user_id, title, description, category, location_text, latitude, longitude, status, district, division) values
 ('00000000-0000-0000-0000-0000000011a1','Road report one here','Potholes make the road unsafe for rickshaws','roads','Dhanmondi, Dhaka',23.7461,90.3742,'verified','dhaka','dhaka'),
 ('00000000-0000-0000-0000-0000000011a1','Road report two here','Potholes make the road unsafe for rickshaws again','roads','Dhanmondi, Dhaka',23.7471,90.3752,'resolved','dhaka','dhaka'),
 ('00000000-0000-0000-0000-0000000011b2','Light report one here','The street light has been dark for a month','streetlight','Mirpur, Dhaka',23.8069,90.3687,'in_progress','dhaka','dhaka'),
 ('00000000-0000-0000-0000-0000000011c3','Pending report here only','This one is only pending review by admin','waste','Zindabazar, Sylhet',24.8949,91.8687,'pending','sylhet','sylhet'),
 ('00000000-0000-0000-0000-0000000011e5','Admin made report here','An admin report that is verified already','water','Agrabad, Chattogram',22.3300,91.8100,'verified','chattogram','chattogram');
update public.reports set resolved_at = created_at + interval '4 days' where status = 'resolved';

insert into public.community_messages (user_id, body) values
 ('00000000-0000-0000-0000-0000000011a1','Message from the top contributor'),
 ('00000000-0000-0000-0000-0000000011b2','Message from the second contributor'),
 ('00000000-0000-0000-0000-0000000011c3','Message from a newcomer'),
 ('00000000-0000-0000-0000-0000000011e5','Message from the admin');

insert into public.p11_msgs select id, body from public.community_messages;

set local role anon;
select public.t_as(null);
do $$
declare n int; t text; ids uuid[];
begin
  select array_agg(id) into ids from public.p11_msgs;
  select count(*) into n from public.community_author_badges(ids);
  perform public.t('BD1 visitors can read badges', n = 2, 'rows=' || n);
  select b.tier into t from public.community_author_badges(ids) b join public.p11_msgs m on m.id = b.message_id where m.body like '%top contributor%';
  perform public.t('BD2 the top contributor is gold', t = 'gold', coalesce(t, 'none'));
  select b.tier into t from public.community_author_badges(ids) b join public.p11_msgs m on m.id = b.message_id where m.body like '%second contributor%';
  perform public.t('BD3 the second is silver', t = 'silver', coalesce(t, 'none'));
  select count(*) into n from public.community_author_badges(ids) b join public.p11_msgs m on m.id = b.message_id where m.body like '%newcomer%' or m.body like '%admin%';
  perform public.t('BD4 newcomers and admins get no hero badge', n = 0, 'rows=' || n);
  select count(*) into n from public.community_author_badges(array[]::uuid[]);
  perform public.t('BD5 an empty list gives nothing', n = 0, 'rows=' || n);
end $$;
reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000011c3');
do $$
declare n int;
begin
  select count(*) into n from public.community_author_badges(array(select id from public.p11_msgs));
  perform public.t('BD6 signed-in users can read badges', n = 2, 'rows=' || n);
end $$;
reset role;
select n, case when passed then 'PASS' else 'FAIL' end as result, test, detail from public.p11_results order by n;
rollback;
