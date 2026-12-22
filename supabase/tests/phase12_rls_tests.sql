begin;
create table public.p12_results (n serial, test text, passed boolean, detail text);
grant all on public.p12_results to anon, authenticated;
grant usage on sequence public.p12_results_n_seq to anon, authenticated;
create function public.t(p_test text, p_ok boolean, p_detail text default '') returns void language sql as
  $$ insert into public.p12_results (test, passed, detail) values (p_test, coalesce(p_ok, false), p_detail) $$;
create function public.t_as(p_uid text) returns void language sql as
  $$ select set_config('request.jwt.claims', case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true) $$;
create function public.t_err(q text) returns text language plpgsql as
  $$ begin execute q; return null; exception when others then return sqlerrm; end $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000012a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p12-a@example.test','{"full_name":"Alice Rahman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000012b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p12-b@example.test','{"full_name":"Bob Sarker"}',now(),now()),
 ('00000000-0000-0000-0000-0000000012e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p12-admin@example.test','{"full_name":"Admin One"}',now(),now());
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000012e5';

insert into public.reports (user_id, title, description, category, location_text, latitude, longitude, status, district, division) values
 ('00000000-0000-0000-0000-0000000012a1','Alice road report one','Potholes make the road unsafe for rickshaws','roads','Dhanmondi, Dhaka',23.7461,90.3742,'resolved','dhaka','dhaka'),
 ('00000000-0000-0000-0000-0000000012a1','Alice road report two','Potholes make the road unsafe for rickshaws again','roads','Dhanmondi, Dhaka',23.7471,90.3752,'verified','dhaka','dhaka'),
 ('00000000-0000-0000-0000-0000000012a1','Alice pending report','Only pending so it earns no points yet here','waste','Dhanmondi, Dhaka',23.7481,90.3762,'pending','dhaka','dhaka'),
 ('00000000-0000-0000-0000-0000000012b2','Bob light report one','The street light has been dark for a month','streetlight','Zindabazar, Sylhet',24.8949,91.8687,'in_progress','sylhet','sylhet'),
 ('00000000-0000-0000-0000-0000000012e5','Admin water report one','An admin report that is verified already','water','Agrabad, Chattogram',22.33,91.81,'verified','chattogram','chattogram');
update public.reports set resolved_at = now() where status = 'resolved';
insert into public.report_votes (report_id, user_id)
 select id, '00000000-0000-0000-0000-0000000012b2' from public.reports where title = 'Alice road report one';
insert into public.report_votes (report_id, user_id)
 select id, '00000000-0000-0000-0000-0000000012a1' from public.reports where title = 'Bob light report one';
insert into public.report_votes (report_id, user_id)
 select id, '00000000-0000-0000-0000-0000000012a1' from public.reports where title = 'Alice road report two';

set local role anon;
select public.t_as(null);
do $$
declare e text; j jsonb;
begin
  e := public.t_err('select public.my_civic_points()');
  perform public.t('PT0 a visitor cannot read points', e is not null, coalesce(e, 'allowed'));
  j := public.monthly_leaderboard();
  perform public.t('LB0 a visitor can read the leaderboard', j ? 'people', j::text);
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000012a1');
do $$
declare j jsonb;
begin
  j := public.my_civic_points();
  perform public.t('PT1 pending reports earn no points', (j->>'reports')::int = 2, j::text);
  perform public.t('PT2 resolved counts', (j->>'resolved')::int = 1, j::text);
  perform public.t('PT3 supports given count, own votes do not', (j->>'supports_given')::int = 1, j::text);
  perform public.t('PT4 supports received count', (j->>'supports_received')::int = 1, j::text);
  perform public.t('PT5 points formula', (j->>'points')::int = 2*5 + 1*15 + 1*2 + 1, j::text);
end $$;
select public.t_as('00000000-0000-0000-0000-0000000012b2');
do $$
declare j jsonb;
begin
  j := public.my_civic_points();
  perform public.t('PT6 another user has their own points', (j->>'points')::int = 1*5 + 0 + 1*2 + 1, j::text);
end $$;

select public.t_as(null);
reset role;
set local role anon;
do $$
declare j jsonb; first_name text; last_month jsonb;
begin
  j := public.monthly_leaderboard();
  first_name := j->'people'->0->>'name';
  perform public.t('LB1 the top person is Alice', first_name = 'Alice R.', coalesce(first_name, 'none'));
  perform public.t('LB2 admins are not ranked', not (j::text like '%Admin%'), 'checked');
  perform public.t('LB3 two people ranked', jsonb_array_length(j->'people') = 2, jsonb_array_length(j->'people')::text);
  perform public.t('LB4 the top district is Dhaka', j->'districts'->0->>'district' = 'dhaka', j->'districts'->0->>'district');
  perform public.t('LB5 pending reports are not shown', not (j::text like '%pending%'), 'checked');
  last_month := public.monthly_leaderboard((current_date - interval '2 months')::date);
  perform public.t('LB6 an old month is empty', jsonb_array_length(last_month->'people') = 0, last_month::text);
  perform public.t('LB7 a null month falls back to now', public.monthly_leaderboard(null) ? 'people', 'ok');
end $$;

reset role;
select n, case when passed then 'PASS' else 'FAIL' end as result, test, detail from public.p12_results order by n;
rollback;
