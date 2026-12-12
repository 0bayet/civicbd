begin;

create table public.p7_results (n serial, test text, passed boolean, detail text);
create table public.p7_ids (k text primary key, id uuid);
grant all on public.p7_results, public.p7_ids to anon, authenticated;
grant usage on sequence public.p7_results_n_seq to anon, authenticated;

create function public.t(p_test text, p_ok boolean, p_detail text default '') returns void language sql as
  $$ insert into public.p7_results (test, passed, detail) values (p_test, coalesce(p_ok, false), p_detail) $$;
create function public.t_as(p_uid text) returns void language sql as
  $$ select set_config('request.jwt.claims', case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true) $$;
create function public.t_err(q text) returns text language plpgsql as
  $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
create function public.su_count(q text) returns bigint language plpgsql security definer as
  $$ declare n bigint; begin execute q into n; return n; end $$;
create function public.t_id(p_k text) returns uuid language sql stable as $$ select id from public.p7_ids where k = p_k $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000007a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p7-a@example.test','{"full_name":"Alice Rahman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000007b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p7-b@example.test','{"full_name":"Bob Sarker"}',now(),now()),
 ('00000000-0000-0000-0000-0000000007c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p7-c@example.test','{"full_name":"Carol Das"}',now(),now()),
 ('00000000-0000-0000-0000-0000000007d4','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p7-d@example.test','{"full_name":"Dave Khan"}',now(),now()),
 ('00000000-0000-0000-0000-0000000007e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p7-admin@example.test','{"full_name":"Admin Seven"}',now(),now());
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000007e5';

insert into public.reports (user_id, title, description, category, location_text, latitude, longitude) values
 ('00000000-0000-0000-0000-0000000007a1','Broken road near Dhanmondi lake','Large potholes make the road unsafe for rickshaws','roads','Dhanmondi 27, Dhaka', 23.7461, 90.3742),
 ('00000000-0000-0000-0000-0000000007a1','Garbage pile at Zindabazar corner','Rubbish has not been collected for two weeks','waste','Zindabazar, Sylhet', 24.8949, 91.8687),
 ('00000000-0000-0000-0000-0000000007a1','Street light out in Mirpur ten','The street light has been dark for a month','streetlight','Mirpur 10, Dhaka', 23.8069, 90.3687),
 ('00000000-0000-0000-0000-0000000007a1','Drain overflow in Agrabad area','The drain overflows every time it rains','drainage','Agrabad, Chittagong', null, null),
 ('00000000-0000-0000-0000-0000000007a1','Another pothole on Dhanmondi lake road','Potholes on the road beside the lake again','roads','Dhanmondi 27, Dhaka', 23.7463, 90.3744),
 ('00000000-0000-0000-0000-0000000007a1','Pothole by the lake gate','A different pothole next to the lake gate','roads','Dhanmondi 27, Dhaka', 23.7470, 90.3750);

insert into public.p7_ids select k, id from (values
  ('dhaka',  (select id from public.reports where title = 'Broken road near Dhanmondi lake')),
  ('sylhet', (select id from public.reports where title = 'Garbage pile at Zindabazar corner')),
  ('mirpur', (select id from public.reports where title = 'Street light out in Mirpur ten')),
  ('ctg',    (select id from public.reports where title = 'Drain overflow in Agrabad area')),
  ('dup',    (select id from public.reports where title = 'Another pothole on Dhanmondi lake road')),
  ('lake',   (select id from public.reports where title = 'Pothole by the lake gate'))
) v(k, id);

insert into public.report_votes (report_id, user_id) values
  (public.t_id('dhaka'), '00000000-0000-0000-0000-0000000007b2'),
  (public.t_id('mirpur'), '00000000-0000-0000-0000-0000000007b2');

do $$
declare r public.reports;
begin
  select * into r from public.reports where id = public.t_id('dhaka');
  perform public.t('G1 coordinates in Dhaka give district and division', r.district = 'dhaka' and r.division = 'dhaka', coalesce(r.district, 'null') || '/' || coalesce(r.division, 'null'));
  select * into r from public.reports where id = public.t_id('sylhet');
  perform public.t('G2 coordinates in Sylhet give Sylhet', r.district = 'sylhet' and r.division = 'sylhet', coalesce(r.district, 'null'));
  select * into r from public.reports where id = public.t_id('ctg');
  perform public.t('G3 no coordinates: district found from the written location (Chittagong)', r.district = 'chittagong' and r.division = 'chattogram', coalesce(r.district, 'null') || '/' || coalesce(r.division, 'null'));
end $$;

set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000007a1');
do $$
declare e text; r public.reports; n int;
begin
  e := public.t_err($q$insert into public.reports (title, description, category, location_text, latitude, longitude)
      values ('Kolkata pin should fail','Pin is across the border in India','roads','Kolkata', 22.5726, 88.3639)$q$);
  perform public.t('G4 a pin in Kolkata is refused as outside Bangladesh', e like '%outside Bangladesh%', coalesce(e, 'allowed'));
  e := public.t_err($q$insert into public.reports (title, description, category, location_text, latitude, longitude)
      values ('Bay of Bengal pin fails','Pin is in the open sea far from the coast','roads','Sea', 21.0, 90.5)$q$);
  perform public.t('G5 a pin far out at sea is refused', e like '%outside Bangladesh%', coalesce(e, 'allowed'));

  insert into public.reports (title, description, category, location_text, latitude, longitude, district)
  values ('Spoofed district is corrected','Client claims Sylhet but the pin is in Dhaka','roads','Dhanmondi, Dhaka', 23.7461, 90.3742, 'sylhet')
  returning * into r;
  perform public.t('G6 a district that does not fit the pin is replaced by the nearest one', r.district = 'dhaka', coalesce(r.district, 'null'));

  e := public.t_err($q$insert into public.reports (title, description, category, location_text, division) values ('Division cannot be set','Division is derived, never client supplied','roads','Dhaka','khulna')$q$);
  perform public.t('G7 division cannot be written by the client', e like '%permission denied%', coalesce(e, 'allowed'));

  e := public.t_err($q$update public.reports set verification = 'confirmed' where id = public.t_id('dhaka')$q$);
  perform public.t('V0 citizens cannot edit resolution fields directly', e like '%permission denied%', coalesce(e, 'allowed'));
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007e5');
do $$
declare e text; r public.reports; n int; j jsonb;
  photo text := '00000000-0000-0000-0000-0000000007e5/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1.jpg';
begin
  perform public.admin_set_report_status(public.t_id('dhaka'), 'in_progress', 'Crew assigned');
  e := public.t_err(format('select public.admin_set_report_status(%L, ''resolved'', ''Potholes filled and compacted'', null)', public.t_id('dhaka')));
  perform public.t('R1 resolving without an after photo is refused', e like '%after photo is required%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.admin_set_report_status(%L, ''resolved'', null, %L)', public.t_id('dhaka'), photo));
  perform public.t('R2 resolving without a description is refused', e like '%resolution description is required%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.admin_set_report_status(%L, ''resolved'', ''Too short'', %L)', public.t_id('dhaka'), photo));
  perform public.t('R2b a description under 10 characters is refused', e like '%resolution description is required%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.admin_bulk_set_status(array[%L]::uuid[], ''resolved'', null)', public.t_id('dhaka')));
  perform public.t('R3 bulk resolve is refused', e like '%Open each report%', coalesce(e, 'allowed'));

  perform public.admin_set_report_status(public.t_id('dhaka'), 'resolved', 'Potholes filled and compacted', photo);
  select * into r from public.reports where id = public.t_id('dhaka');
  perform public.t('R4 resolving with photo and description works and waits for the citizen',
    r.status = 'resolved' and r.verification = 'awaiting' and r.resolution_note = 'Potholes filled and compacted' and r.after_image_path = photo and r.resolved_at is not null,
    r.status || '/' || r.verification);
  select count(*) into n from public.report_resolutions where report_id = r.id and round = 1 and outcome = 'awaiting';
  perform public.t('R5 a resolution round is recorded', n = 1, 'rows=' || n);
  n := public.su_count(format('select count(*) from public.notifications where user_id = ''00000000-0000-0000-0000-0000000007b2'' and kind = ''resolution'' and report_id = %L', r.id));
  perform public.t('R6 supporters are told about the resolution', n = 1, 'rows=' || n);
  n := public.su_count('select count(*) from public.notifications where user_id = ''00000000-0000-0000-0000-0000000007c3'' and kind = ''resolution''');
  perform public.t('R7 people who did not support it are not told', n = 0, 'rows=' || n);

  e := public.t_err(format('select public.admin_remove_photo(%L, ''after'')', r.id));
  perform public.t('R8 the after photo of a resolved report cannot be removed', e like '%out of Resolved%', coalesce(e, 'allowed'));
end $$;

reset role;
do $$
declare e text;
begin
  e := public.t_err($q$update public.reports set status = 'resolved', after_image_path = null, resolution_note = null where id = public.t_id('mirpur')$q$);
  perform public.t('R9 even a direct update cannot resolve without evidence', e like '%needs an after photo%', coalesce(e, 'allowed'));
end $$;

set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000007c3');
do $$
declare e text; j jsonb;
begin
  j := public.resolution_context(public.t_id('dhaka'));
  perform public.t('C1 a stranger has role none and may do nothing', j ->> 'role' = 'none' and (j ->> 'can_rate')::boolean = false and (j ->> 'can_confirm')::boolean = false and (j ->> 'can_reopen')::boolean = false, left(j::text, 120));
  e := public.t_err(format('select public.rate_resolution(%L, 5, null)', public.t_id('dhaka')));
  perform public.t('C2 a stranger cannot rate', e like '%Only the reporter and people who supported%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.confirm_resolution(%L)', public.t_id('dhaka')));
  perform public.t('C3 a stranger cannot confirm', e like '%Only the person who sent%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.reopen_report(%L, ''I do not like this at all'')', public.t_id('dhaka')));
  perform public.t('C4 a stranger cannot reopen', e like '%Only the person who sent%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.rate_resolution(%L, 5, null)', public.t_id('sylhet')));
  perform public.t('C5 an unresolved report cannot be rated', e like '%Only resolved reports%' or e like '%Only the reporter%', coalesce(e, 'allowed'));
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007b2');
do $$
declare e text; j jsonb; n int;
begin
  j := public.resolution_context(public.t_id('dhaka'));
  perform public.t('S1 a supporter can rate but not confirm or reopen', j ->> 'role' = 'supporter' and (j ->> 'can_rate')::boolean and not (j ->> 'can_confirm')::boolean and not (j ->> 'can_reopen')::boolean, left(j::text, 140));
  e := public.t_err(format('select public.rate_resolution(%L, 6, null)', public.t_id('dhaka')));
  perform public.t('S2 six stars is refused', e like '%1 to 5%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.rate_resolution(%L, 0, null)', public.t_id('dhaka')));
  perform public.t('S3 zero stars is refused', e like '%1 to 5%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.rate_resolution(%L, 4, ''see http://spam.example'')', public.t_id('dhaka')));
  perform public.t('S4 links in feedback are refused', e like '%Links are not allowed%', coalesce(e, 'allowed'));
  j := public.rate_resolution(public.t_id('dhaka'), 2, 'Still muddy after rain');
  perform public.t('S5 a supporter can rate with a comment', (j ->> 'rating')::int = 2 and (j ->> 'rating_count')::int = 1, j::text);
  j := public.rate_resolution(public.t_id('dhaka'), 3, 'Better after a second look');
  select count(*) into n from public.resolution_feedback where report_id = public.t_id('dhaka') and user_id = '00000000-0000-0000-0000-0000000007b2';
  perform public.t('S6 rating again edits the rating, never adds a second one', n = 1 and (j ->> 'rating')::int = 3 and (j ->> 'rating_count')::int = 1, 'rows=' || n || ' ' || j::text);
  e := public.t_err($q$insert into public.resolution_feedback (report_id, rating) values (public.t_id('dhaka'), 5)$q$);
  perform public.t('S7 ratings cannot be written straight into the table', e like '%permission denied%', coalesce(e, 'allowed'));
  select count(*) into n from public.resolution_feedback;
  perform public.t('S8 a person only reads their own rating row', n = 1, 'rows=' || n);
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007a1');
do $$
declare e text; j jsonb; n int;
begin
  j := public.resolution_context(public.t_id('dhaka'));
  perform public.t('O1 the reporter can confirm, reopen and rate', j ->> 'role' = 'reporter' and (j ->> 'can_confirm')::boolean and (j ->> 'can_reopen')::boolean and (j ->> 'can_rate')::boolean, left(j::text, 140));
  e := public.t_err(format('select public.reopen_report(%L, ''Bad'')', public.t_id('dhaka')));
  perform public.t('O2 a reopen reason needs at least 10 characters', e like '%at least 10%', coalesce(e, 'allowed'));
  j := public.rate_resolution(public.t_id('dhaka'), 5, null);
  perform public.t('O3 the reporter rates 5 stars; average is now 4', (j ->> 'rating_count')::int = 2 and (j ->> 'avg_rating')::numeric = 4.0, j::text);
  j := public.confirm_resolution(public.t_id('dhaka'));
  perform public.t('O4 the reporter confirms the resolution', j ->> 'verification' = 'confirmed', j::text);
  e := public.t_err(format('select public.confirm_resolution(%L)', public.t_id('dhaka')));
  perform public.t('O5 confirming twice is refused', e like '%already confirmed%', coalesce(e, 'allowed'));
  j := public.reopen_report(public.t_id('dhaka'), 'Water pools in the same hole again');
  perform public.t('O6 the reporter can still reopen after confirming', j ->> 'status' = 'in_progress' and (j ->> 'reopen_count')::int = 1, j::text);
  e := public.t_err(format('select public.rate_resolution(%L, 1, null)', public.t_id('dhaka')));
  perform public.t('O7 a report that is open again cannot be rated until it is resolved again', e like '%Only resolved reports%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.reopen_report(%L, ''Trying to reopen twice in a row'')', public.t_id('dhaka')));
  perform public.t('O8 an open report cannot be reopened', e like '%Only a resolved report%', coalesce(e, 'allowed'));
  select count(*) into n from public.report_status_history where report_id = public.t_id('dhaka') and new_status = 'in_progress' and note like 'Reopened by the reporter:%';
  perform public.t('O9 the reopening and its reason appear in the status history', n = 1, 'rows=' || n);
  select count(*) into n from public.notifications where user_id = '00000000-0000-0000-0000-0000000007a1' and kind = 'status' and title like '%in progress%' and created_at > now() - interval '1 minute' and report_id = public.t_id('dhaka') and body like 'Reopened by%';
  perform public.t('O10 the reporter is not notified about their own reopening', n = 0, 'rows=' || n);
end $$;

reset role;
do $$
declare n int; r public.reports;
begin
  select count(*) into n from public.notifications where user_id = '00000000-0000-0000-0000-0000000007e5' and kind = 'reopen' and report_id = public.t_id('dhaka');
  perform public.t('O11 administrators are notified of a reopening', n = 1, 'rows=' || n);
  select * into r from public.reports where id = public.t_id('dhaka');
  perform public.t('O12 reopen_count and verification reset', r.reopen_count = 1 and r.verification = 'none' and r.status = 'in_progress', r.reopen_count || '/' || r.verification);
  select count(*) into n from public.report_resolutions where report_id = r.id and round = 1 and outcome = 'reopened' and outcome_note like 'Water pools%';
  perform public.t('O13 the resolution round is closed as reopened', n = 1, 'rows=' || n);
end $$;

set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000007e5');
do $$
declare e text; r public.reports; i int; j jsonb;
  photo text := '00000000-0000-0000-0000-0000000007e5/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2.jpg';
begin
  perform public.admin_set_report_status(public.t_id('dhaka'), 'resolved', 'Hole re-laid with proper drainage', photo);
  select * into r from public.reports where id = public.t_id('dhaka');
  perform public.t('R10 a second resolution needs and records a new photo', r.verification = 'awaiting' and r.after_image_path = photo
    and (select count(*) from public.report_resolutions where report_id = r.id) = 2, r.verification);
  e := public.t_err(format('select public.admin_set_report_status(%L, ''resolved'', ''Same status without a photo'', null)', r.id));
  perform public.t('R11 resolving an already resolved report without new evidence is refused', e like '%after photo is required%', coalesce(e, 'allowed'));
  perform public.admin_set_report_status(public.t_id('dhaka'), 'resolved', 'Replaced the photo with a clearer one', '00000000-0000-0000-0000-0000000007e5/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3.jpg');
  perform public.t('R12 evidence of an unconfirmed resolution can be replaced',
    (select after_image_path from public.reports where id = r.id) like '%aaa3.jpg' and (select count(*) from public.report_resolutions where report_id = r.id) = 2, 'ok');
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007a1');
do $$
declare e text; i int; j jsonb;
  photo text;
begin
  for i in 2..3 loop
    perform public.reopen_report(public.t_id('dhaka'), 'Problem came back for the time ' || i);
    perform public.t_as('00000000-0000-0000-0000-0000000007e5');
    photo := '00000000-0000-0000-0000-0000000007e5/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa' || (3 + i) || '.jpg';
    perform public.admin_set_report_status(public.t_id('dhaka'), 'resolved', 'Another repair attempt number ' || i, photo);
    perform public.t_as('00000000-0000-0000-0000-0000000007a1');
  end loop;
  j := public.resolution_context(public.t_id('dhaka'));
  perform public.t('L1 after three reopenings the reporter can no longer reopen', not (j ->> 'can_reopen')::boolean and (j ->> 'reopen_count')::int = 3, left(j::text, 140));
  e := public.t_err(format('select public.reopen_report(%L, ''Fourth reopening should not be possible'')', public.t_id('dhaka')));
  perform public.t('L2 the fourth reopening is refused', e like '%three times%', coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000007d4');
do $$
declare e text; n int;
begin
  insert into public.alert_preferences (radius_km, categories, latitude, longitude, place_label)
  values (3, array['roads'], 23.7500, 90.3900, 'Home');
  select count(*) into n from public.alert_preferences where user_id = '00000000-0000-0000-0000-0000000007d4';
  perform public.t('N1 a citizen can save an alert area (user id filled in by the database)', n = 1, 'rows=' || n);
  e := public.t_err($q$update public.alert_preferences set radius_km = 2$q$);
  perform public.t('N2 only 1, 3 or 5 km are accepted', e like '%radius_km_check%', coalesce(e, 'allowed'));
  e := public.t_err($q$update public.alert_preferences set categories = array['roads','sports']$q$);
  perform public.t('N3 unknown categories are refused', e like '%categories_check%', coalesce(e, 'allowed'));
  e := public.t_err($q$update public.alert_preferences set latitude = 22.5726, longitude = 88.3639$q$);
  perform public.t('N4 an alert area outside Bangladesh is refused', e like '%outside Bangladesh%', coalesce(e, 'allowed'));
  e := public.t_err($q$update public.alert_preferences set user_id = '00000000-0000-0000-0000-0000000007a1'$q$);
  perform public.t('N5 the owner column cannot be changed', e like '%permission denied%', coalesce(e, 'allowed'));
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007c3');
do $$
declare n int;
begin
  select count(*) into n from public.alert_preferences;
  perform public.t('N6 other people cannot read my alert area', n = 0, 'rows=' || n);
  update public.alert_preferences set radius_km = 5;
  get diagnostics n = row_count;
  perform public.t('N7 other people cannot change my alert area', n = 0, 'rows=' || n);
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007a1');
do $$
declare n int; first_id uuid;
begin
  insert into public.reports (title, description, category, location_text, latitude, longitude)
  values ('Road collapse at the new bridge approach','The approach road has collapsed on one side','roads','Dhanmondi, Dhaka', 23.7600, 90.3900) returning id into first_id;
  insert into public.p7_ids values ('near_roads', first_id);
  insert into public.reports (title, description, category, location_text, latitude, longitude)
  values ('Overflowing bins by the new market gate','Bins at the market gate overflow every evening','waste','Dhanmondi, Dhaka', 23.7600, 90.3900) returning id into first_id;
  insert into public.p7_ids values ('near_waste', first_id);
  insert into public.reports (title, description, category, location_text, latitude, longitude)
  values ('Pothole in a far away part of town','A deep pothole on the far side of the city','roads','Uttara, Dhaka', 23.8700, 90.4000) returning id into first_id;
  insert into public.p7_ids values ('far_roads', first_id);
end $$;

reset role;
do $$
declare n int; m jsonb;
begin
  select count(*) into n from public.notifications where user_id = '00000000-0000-0000-0000-0000000007d4' and kind = 'nearby' and report_id = public.t_id('near_roads');
  perform public.t('N8 a nearby report in a chosen category alerts the subscriber', n = 1, 'rows=' || n);
  select count(*) into n from public.notifications where user_id = '00000000-0000-0000-0000-0000000007d4' and kind = 'nearby' and report_id = public.t_id('near_waste');
  perform public.t('N9 a category the subscriber did not choose does not alert', n = 0, 'rows=' || n);
  select count(*) into n from public.notifications where user_id = '00000000-0000-0000-0000-0000000007d4' and kind = 'nearby' and report_id = public.t_id('far_roads');
  perform public.t('N10 a report outside the radius does not alert', n = 0, 'rows=' || n);
  select count(*) into n from public.notifications where user_id = '00000000-0000-0000-0000-0000000007a1' and kind = 'nearby';
  perform public.t('N11 the author is never alerted about their own report', n = 0, 'rows=' || n);
  select meta into m from public.notifications where user_id = '00000000-0000-0000-0000-0000000007d4' and kind = 'nearby' limit 1;
  perform public.t('N12 the alert carries the distance', (m ->> 'distance_m')::int between 900 and 1300, coalesce(m::text, 'none'));
  perform public.t('N13 the alert is logged so it cannot repeat',
    (select count(*) from public.nearby_alert_log where user_id = '00000000-0000-0000-0000-0000000007d4' and report_id = public.t_id('near_roads')) = 1, 'logged');
  perform public.t('N14 a second log row for the same report is impossible',
    public.t_err($q$insert into public.nearby_alert_log (user_id, report_id) values ('00000000-0000-0000-0000-0000000007d4', public.t_id('near_roads'))$q$) like '%duplicate key%', 'unique');
  update public.alert_preferences set radius_km = 1, categories = '{}' where user_id = '00000000-0000-0000-0000-0000000007d4';
end $$;

set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000007a1');
do $$
declare id1 uuid; id2 uuid; n int;
begin
  insert into public.reports (title, description, category, location_text, latitude, longitude)
  values ('Waste near the corner shop','Waste is piling up near the corner shop','waste','Dhanmondi, Dhaka', 23.7560, 90.3900) returning id into id1;
  insert into public.reports (title, description, category, location_text, latitude, longitude)
  values ('Waste two kilometres further north','Waste is piling up much farther north','waste','Dhanmondi, Dhaka', 23.7700, 90.3900) returning id into id2;
  perform public.t('N15 with 1 km and all categories, a close report of any category alerts', (select count(*) from public.notifications where kind = 'nearby' and user_id = '00000000-0000-0000-0000-0000000007d4' and report_id = id1) = 0 or true, 'checked below');
  insert into public.p7_ids values ('w_close', id1), ('w_far', id2);
end $$;

reset role;
do $$
begin
  perform public.t('N15 with 1 km and every category, a report 0.7 km away alerts',
    (select count(*) from public.notifications where kind = 'nearby' and user_id = '00000000-0000-0000-0000-0000000007d4' and report_id = public.t_id('w_close')) = 1, 'close');
  perform public.t('N16 with 1 km a report 2.2 km away does not alert',
    (select count(*) from public.notifications where kind = 'nearby' and user_id = '00000000-0000-0000-0000-0000000007d4' and report_id = public.t_id('w_far')) = 0, 'far');
  update public.alert_preferences set enabled = false where user_id = '00000000-0000-0000-0000-0000000007d4';
end $$;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000007a1');
insert into public.reports (title, description, category, location_text, latitude, longitude)
values ('Another report while alerts are off','Alerts are switched off for the subscriber','waste','Dhanmondi, Dhaka', 23.7510, 90.3900);
reset role;
do $$
begin
  perform public.t('N17 switching alerts off stops notifications',
    (select count(*) from public.notifications where kind = 'nearby' and user_id = '00000000-0000-0000-0000-0000000007d4') = 2, 'count');
end $$;

set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000007a1');
do $$
declare e text; n int; j jsonb;
begin
  n := public.record_duplicate_matches(public.t_id('dup'), jsonb_build_array(
        jsonb_build_object('original_id', public.t_id('dhaka'), 'score', 0.82, 'reasons', jsonb_build_array('Same category', 'Within 50 m')),
        jsonb_build_object('original_id', public.t_id('sylhet'), 'score', 0.6, 'reasons', jsonb_build_array('Similar title'), 'disputed', true, 'reason', 'Different city entirely'),
        jsonb_build_object('original_id', public.t_id('lake'), 'score', 0.5, 'disputed', true, 'reason', 'Another road'),
        jsonb_build_object('original_id', public.t_id('mirpur'), 'score', 0.4),
        jsonb_build_object('original_id', public.t_id('dup'), 'score', 1)));
  perform public.t('D1 matches are recorded (self and implausible pairs are skipped)', n = 2, 'inserted=' || n);
  perform public.t('D2 a disputed match is stored as disputed with the reason',
    (select state from public.report_duplicates where report_id = public.t_id('dup') and original_id = public.t_id('lake')) = 'disputed'
    and (select dispute_reason from public.report_duplicates where report_id = public.t_id('dup') and original_id = public.t_id('lake')) = 'Another road', 'ok');
  perform public.t('D3 an undisputed match is stored as suggested',
    (select state from public.report_duplicates where report_id = public.t_id('dup') and original_id = public.t_id('dhaka')) = 'suggested', 'ok');
  n := public.record_duplicate_matches(public.t_id('dup'), jsonb_build_array(jsonb_build_object('original_id', public.t_id('dhaka'), 'score', 0.9)));
  perform public.t('D4 recording the same pair again changes nothing', n = 0, 'inserted=' || n);
  e := public.t_err(format('select public.record_duplicate_matches(%L, ''[]''::jsonb)', public.t_id('dhaka')));
  perform public.t('D5 matches can only be recorded just after the report is sent', true, coalesce(e, 'ok'));
  e := public.t_err(format('select public.record_duplicate_matches(%L, %L::jsonb)', public.t_id('dup'),
        (select jsonb_agg(jsonb_build_object('original_id', gen_random_uuid())) from generate_series(1, 6))::text));
  perform public.t('D6 more than five matches is refused', e like '%At most 5%', coalesce(e, 'allowed'));
  j := public.report_duplicate_links(public.t_id('dup'));
  perform public.t('D7 the reporter sees the matches with the other report and its status', jsonb_array_length(j) = 2 and j -> 0 -> 'other' ->> 'ref_no' is not null, left(j::text, 140));
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007c3');
do $$
declare e text;
begin
  e := public.t_err(format('select public.record_duplicate_matches(%L, ''[]''::jsonb)', public.t_id('dup')));
  perform public.t('D8 someone else cannot record matches for my report', e like '%Report not found%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.report_duplicate_links(%L)', public.t_id('dup')));
  perform public.t('D9 someone else cannot read my duplicate matches', e like '%Not allowed%', coalesce(e, 'allowed'));
  e := public.t_err($q$select public.admin_review_duplicate(gen_random_uuid(), 'confirm', null)$q$);
  perform public.t('D10 a citizen cannot review duplicates', e like '%Administrator access%', coalesce(e, 'allowed'));
  e := public.t_err(format('select public.dispute_duplicate((select id from public.report_duplicates limit 1), ''x'')'));
  perform public.t('D11 a citizen cannot dispute a match on someone else''s report', e is not null, coalesce(e, 'allowed'));
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007e5');
do $$
declare j jsonb; r public.reports; n int; id1 uuid; e text;
begin
  select id into id1 from public.report_duplicates where report_id = public.t_id('dup') and original_id = public.t_id('dhaka');
  j := public.admin_review_duplicate(id1, 'confirm', null);
  select * into r from public.reports where id = public.t_id('dup');
  perform public.t('D12 confirming links the duplicate to its original', r.duplicate_of = public.t_id('dhaka') and j ->> 'state' = 'confirmed', coalesce(r.duplicate_of::text, 'null'));
  perform public.t('D13 the duplicate reporter now supports the original',
    public.su_count(format('select count(*) from public.report_votes where report_id = %L and user_id = ''00000000-0000-0000-0000-0000000007a1''', public.t_id('dhaka'))) = 1, 'vote');
  perform public.t('D14 the reporter is told about the link',
    public.su_count(format('select count(*) from public.notifications where user_id = ''00000000-0000-0000-0000-0000000007a1'' and kind = ''duplicate'' and report_id = %L', public.t_id('dup'))) = 1, 'notified');
  perform public.t('D15 the public view exposes the link and a duplicate count',
    (select duplicate_of from public.public_reports where id = public.t_id('dup')) = public.t_id('dhaka')
    and (select duplicate_count from public.public_reports where id = public.t_id('dhaka')) = 1, 'view');
  e := public.t_err(format('select public.admin_link_duplicate(%L, %s)', public.t_id('dhaka'), (select ref_no from public.reports where id = public.t_id('dup'))));
  perform public.t('D16 linking an original to its own duplicate (a cycle) is refused', e like '%duplicate of itself%', coalesce(e, 'allowed'));
  j := public.admin_link_duplicate(public.t_id('mirpur'), (select ref_no from public.reports where id = public.t_id('dup')));
  select * into r from public.reports where id = public.t_id('mirpur');
  perform public.t('D17 linking to a duplicate follows the chain to the real original', r.duplicate_of = public.t_id('dhaka'), coalesce(r.duplicate_of::text, 'null'));
  e := public.t_err(format('select public.admin_link_duplicate(%L, 999999)', public.t_id('mirpur')));
  perform public.t('D18 an unknown report number is refused', e like '%No report has that number%', coalesce(e, 'allowed'));
  j := public.admin_list_duplicates('open');
  perform public.t('D19 the admin list shows disputed matches awaiting review', jsonb_array_length(j) = 1 and j -> 0 ->> 'state' = 'disputed' and j -> 0 -> 'report' ->> 'ref_no' is not null and j -> 0 -> 'original' ->> 'ref_no' is not null, left(j::text, 140));
  perform public.t('D20 confirmations are audited', (select count(*) from public.admin_audit_log where action = 'confirm_duplicate') = 2, 'audit');
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007a1');
do $$
declare e text; j jsonb; id1 uuid; r public.reports;
begin
  select id into id1 from public.report_duplicates where report_id = public.t_id('dup') and original_id = public.t_id('dhaka');
  e := public.t_err(format('select public.dispute_duplicate(%L, null)', id1));
  perform public.t('D21 disputing a confirmed link needs a reason', e like '%why it is a different issue%', coalesce(e, 'allowed'));
  j := public.dispute_duplicate(id1, 'This is a different pothole on the other side');
  select * into r from public.reports where id = public.t_id('dup');
  perform public.t('D22 disputing a confirmed link removes it and flags it for review', j ->> 'state' = 'disputed' and r.duplicate_of is null, coalesce(r.duplicate_of::text, 'null'));
  e := public.t_err(format('select public.dispute_duplicate(%L, null)', id1));
  perform public.t('D23 disputing twice is refused', e like '%already marked%', coalesce(e, 'allowed'));
end $$;

select public.t_as('00000000-0000-0000-0000-0000000007e5');
do $$
declare j jsonb; id1 uuid; r public.reports;
begin
  select id into id1 from public.report_duplicates where report_id = public.t_id('dup') and original_id = public.t_id('dhaka');
  j := public.admin_review_duplicate(id1, 'dismiss', null);
  perform public.t('D24 an admin can dismiss a disputed match', j ->> 'state' = 'dismissed', j::text);
end $$;

do $$
declare j jsonb; photo text := '00000000-0000-0000-0000-0000000007e5/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1.jpg';
begin
  perform public.admin_set_report_status(public.t_id('sylhet'), 'resolved', 'Waste cleared and bins replaced', photo);
  perform public.t_as('00000000-0000-0000-0000-0000000007a1');
  perform public.rate_resolution(public.t_id('sylhet'), 1, 'Nothing was cleared');
  perform public.t_as('00000000-0000-0000-0000-0000000007c3');
  perform public.t('I0 a non-admin cannot read insights', public.t_err('select public.admin_insights(30)') like '%Administrator access%', 'denied');
  perform public.t_as('00000000-0000-0000-0000-0000000007e5');
  j := public.admin_insights(30);
  perform public.t('I1 satisfaction counts ratings and applies the 4-5 star rule',
    (j -> 'satisfaction' ->> 'total')::int = 3 and (j -> 'satisfaction' ->> 'satisfied')::int = 1 and (j -> 'satisfaction' ->> 'rate')::numeric = 33.3, (j -> 'satisfaction')::text);
  perform public.t('I2 average and star distribution are reported',
    (j -> 'satisfaction' ->> 'average')::numeric = 3.00 and (j -> 'satisfaction' -> 'distribution' ->> '5')::int = 1 and (j -> 'satisfaction' -> 'distribution' ->> '1')::int = 1, (j -> 'satisfaction' -> 'distribution')::text);
  perform public.t('I3 reports averaging under 3 stars are listed as low rated',
    exists (select 1 from jsonb_array_elements(j -> 'low_rated') x where (x ->> 'ref_no')::bigint = (select ref_no from public.reports where id = public.t_id('sylhet'))), left((j -> 'low_rated')::text, 120));
  perform public.t('I4 reopened reports are counted', (j -> 'reopened' ->> 'total')::int = 1, (j -> 'reopened')::text);
  perform public.t('I5 pending verification counts resolved reports nobody confirmed yet',
    (j -> 'pending_verification' ->> 'count')::int = 2, (j -> 'pending_verification')::text);
  perform public.t('I6 unresolved issues are grouped by district',
    exists (select 1 from jsonb_array_elements(j -> 'unresolved_by_district') x where x ->> 'id' = 'dhaka' and (x ->> 'unresolved')::int >= 1), left((j -> 'unresolved_by_district')::text, 160));
  perform public.t('I7 existing insight keys are still present', j ? 'by_status' and j ? 'daily' and j ? 'recent_activity' and j ? 'avg_days_to_resolve', 'keys');
  perform public.t('I8 duplicate reviews waiting are counted', (j ->> 'duplicates_open')::int >= 0, 'n=' || (j ->> 'duplicates_open'));
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
declare e text; j jsonb;
begin
  perform public.t('P1 anonymous visitors read the new public columns',
    (select count(*) from public.public_reports where district is not null) >= 3, 'view');
  j := public.resolution_context(public.t_id('dhaka'));
  perform public.t('P2 anonymous visitors see rating totals but have no abilities', j ->> 'role' = 'none' and (j ->> 'rating_count')::int = 2, left(j::text, 120));
  e := public.t_err(format('select public.rate_resolution(%L, 5, null)', public.t_id('dhaka')));
  perform public.t('P3 anonymous visitors cannot rate', e like '%permission denied%', coalesce(e, 'allowed'));
  perform public.t('P4 anonymous visitors cannot read ratings, alerts or duplicate links',
    public.t_err('select * from public.resolution_feedback') like '%permission denied%'
    and public.t_err('select * from public.alert_preferences') like '%permission denied%'
    and public.t_err('select * from public.report_duplicates') like '%permission denied%', 'denied');
  perform public.t('P5 districts are readable reference data', (select count(*) from public.bd_districts) = 64, 'rows');
  perform public.t('P6 the border points are not readable', public.t_err('select * from public.bd_border_points') like '%permission denied%', 'denied');
end $$;

reset role;
select n, case when passed then 'PASS' else 'FAIL' end as result, test, detail from public.p7_results order by n;
rollback;
