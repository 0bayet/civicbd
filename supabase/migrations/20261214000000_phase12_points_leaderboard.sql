create or replace function public.my_civic_points()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reports int;
  v_resolved int;
  v_given int;
  v_received int;
begin
  if v_uid is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  select count(*) filter (where r.status in ('verified', 'in_progress', 'resolved')),
         count(*) filter (where r.status = 'resolved')
    into v_reports, v_resolved
  from public.reports r
  where r.user_id = v_uid and r.duplicate_of is null;
  select count(*) into v_given
  from public.report_votes v join public.reports r on r.id = v.report_id
  where v.user_id = v_uid and r.user_id <> v_uid;
  select count(*) into v_received
  from public.report_votes v join public.reports r on r.id = v.report_id
  where r.user_id = v_uid and v.user_id <> v_uid;
  return jsonb_build_object(
    'reports', v_reports,
    'resolved', v_resolved,
    'supports_given', v_given,
    'supports_received', v_received,
    'points', v_reports * 5 + v_resolved * 15 + v_given * 2 + least(v_received, 50)
  );
end
$$;
revoke all on function public.my_civic_points() from public, anon, authenticated;
grant execute on function public.my_civic_points() to authenticated;

create or replace function public.monthly_leaderboard(p_month date default current_date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select date_trunc('month', coalesce(p_month, current_date))::timestamptz as s,
           (date_trunc('month', coalesce(p_month, current_date)) + interval '1 month')::timestamptz as e
  ),
  good as (
    select r.* from public.reports r
    where r.status in ('verified', 'in_progress', 'resolved') and r.duplicate_of is null
  ),
  people as (
    select g.user_id,
           count(*) filter (where g.created_at >= b.s and g.created_at < b.e) as made,
           count(*) filter (where g.status = 'resolved' and g.resolved_at >= b.s and g.resolved_at < b.e) as fixed
    from good g cross join bounds b
    group by g.user_id
  ),
  scored as (
    select p.user_id, p.made::int as reports, p.fixed::int as resolved,
           (p.made * 5 + p.fixed * 15)::int as points
    from people p
    where p.made * 5 + p.fixed * 15 > 0
  ),
  top_people as (
    select public.short_name(pr.full_name) as name, s.reports, s.resolved, s.points
    from scored s join public.profiles pr on pr.id = s.user_id
    where pr.role <> 'admin' and not coalesce(pr.is_blocked, false)
    order by s.points desc, s.resolved desc, pr.full_name
    limit 10
  ),
  top_districts as (
    select g.district, g.division,
           count(*) filter (where g.status = 'resolved' and g.resolved_at >= b.s and g.resolved_at < b.e)::int as resolved,
           count(*) filter (where g.created_at >= b.s and g.created_at < b.e)::int as reports
    from good g cross join bounds b
    where g.district is not null
    group by g.district, g.division
    having count(*) filter (where g.status = 'resolved' and g.resolved_at >= b.s and g.resolved_at < b.e) > 0
        or count(*) filter (where g.created_at >= b.s and g.created_at < b.e) > 0
    order by 3 desc, 4 desc, 1
    limit 10
  )
  select jsonb_build_object(
    'month', to_char((select s from bounds), 'YYYY-MM'),
    'people', coalesce((select jsonb_agg(to_jsonb(t)) from (select * from top_people) t), '[]'::jsonb),
    'districts', coalesce((select jsonb_agg(to_jsonb(d)) from (select * from top_districts) d), '[]'::jsonb)
  )
$$;
revoke all on function public.monthly_leaderboard(date) from public, anon, authenticated;
grant execute on function public.monthly_leaderboard(date) to anon, authenticated;
