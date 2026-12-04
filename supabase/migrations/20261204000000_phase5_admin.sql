create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "reports_select_admin" on public.reports;
create policy "reports_select_admin" on public.reports for select to authenticated
  using ( public.is_admin() );

drop policy if exists "report_history_select_admin" on public.report_status_history;
create policy "report_history_select_admin" on public.report_status_history for select to authenticated
  using ( public.is_admin() );

drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin" on public.profiles for select to authenticated
  using ( public.is_admin() );

drop policy if exists "report_images_select_admin" on storage.objects;
create policy "report_images_select_admin" on storage.objects for select to authenticated
  using ( bucket_id = 'report-images' and public.is_admin() );

create table if not exists public.admin_notes (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.reports (id) on delete cascade,
  author_id  uuid default auth.uid() references auth.users (id) on delete set null,
  note       text not null check (char_length(btrim(note)) between 2 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists admin_notes_report_idx on public.admin_notes (report_id, created_at desc);

revoke all on public.admin_notes from anon, authenticated;
grant select on public.admin_notes to authenticated;
grant insert (report_id, note) on public.admin_notes to authenticated;

alter table public.admin_notes enable row level security;
alter table public.admin_notes force row level security;

drop policy if exists "admin_notes_select_admin" on public.admin_notes;
create policy "admin_notes_select_admin" on public.admin_notes for select to authenticated
  using ( public.is_admin() );

drop policy if exists "admin_notes_insert_admin" on public.admin_notes;
create policy "admin_notes_insert_admin" on public.admin_notes for insert to authenticated
  with check ( public.is_admin() and author_id = (select auth.uid()) );

create or replace function public.log_report_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(coalesce(current_setting('civicbd.status_note', true), '')), '');
begin
  if tg_op = 'INSERT' then
    insert into public.report_status_history (report_id, old_status, new_status, changed_by)
    values (new.id, null, new.status, new.user_id);
  elsif new.status is distinct from old.status then
    insert into public.report_status_history (report_id, old_status, new_status, changed_by, note)
    values (new.id, old.status, new.status, (select auth.uid()), left(v_note, 500));
  end if;
  return new;
end;
$$;

revoke all on function public.log_report_status() from public, anon, authenticated;

create or replace function public.admin_set_report_status(
  p_report_id uuid,
  p_status text,
  p_note text default null,
  p_after_image_path text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_old  text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_row  public.reports;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('pending','verified','in_progress','resolved','rejected') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Note is too long (500 characters at most)' using errcode = '22023';
  end if;
  if p_status = 'rejected' and (v_note is null or char_length(v_note) < 5) then
    raise exception 'A reason is required to reject a report' using errcode = '22023';
  end if;
  if p_after_image_path is not null then
    if p_status <> 'resolved' then
      raise exception 'A resolution photo can only be added when marking a report resolved' using errcode = '22023';
    end if;
    if p_after_image_path not like v_uid::text || '/%'
       or p_after_image_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' then
      raise exception 'Invalid resolution photo' using errcode = '22023';
    end if;
  end if;

  select status into v_old from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  if v_old = p_status and p_after_image_path is null then
    raise exception 'The report already has this status' using errcode = '22023';
  end if;

  perform set_config('civicbd.status_note', coalesce(v_note, ''), true);

  update public.reports
     set status = p_status,
         after_image_path = coalesce(p_after_image_path, after_image_path)
   where id = p_report_id
  returning * into v_row;

  return jsonb_build_object('id', v_row.id, 'ref_no', v_row.ref_no, 'status', v_row.status, 'updated_at', v_row.updated_at);
end;
$$;

revoke all on function public.admin_set_report_status(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_set_report_status(uuid, text, text, text) to authenticated;

create or replace function public.admin_insights(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 7), 180);
  v_result jsonb;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'days', v_days,
    'total', (select count(*) from public.reports),
    'by_status', coalesce((select jsonb_object_agg(status, n) from (
        select status, count(*)::int as n from public.reports group by status) s), '{}'::jsonb),
    'by_category', coalesce((select jsonb_object_agg(category, n) from (
        select category, count(*)::int as n from public.reports group by category) c), '{}'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d::date, 'count', coalesce(n, 0)) order by d)
        from generate_series((current_date - (v_days - 1))::timestamp, current_date::timestamp, interval '1 day') d
        left join (
          select created_at::date as day, count(*)::int as n from public.reports
          where created_at >= current_date - (v_days - 1) group by 1
        ) r on r.day = d::date), '[]'::jsonb),
    'avg_days_to_resolve', (select round((avg(extract(epoch from (h.created_at - r.created_at)) / 86400))::numeric, 1)
        from public.report_status_history h
        join public.reports r on r.id = h.report_id
        where h.new_status = 'resolved'),
    'resolved_last_period', (select count(distinct h.report_id)::int from public.report_status_history h
        where h.new_status = 'resolved' and h.created_at >= now() - make_interval(days => v_days)),
    'recent_activity', coalesce((select jsonb_agg(a) from (
        select jsonb_build_object(
                 'at', h.created_at,
                 'report_id', r.id,
                 'ref_no', r.ref_no,
                 'title', r.title,
                 'old_status', h.old_status,
                 'new_status', h.new_status,
                 'note', h.note,
                 'by_admin', (h.changed_by is not null and h.changed_by <> r.user_id)
               ) as a
        from public.report_status_history h
        join public.reports r on r.id = h.report_id
        order by h.created_at desc
        limit 25) x), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_insights(int) from public, anon, authenticated;
grant execute on function public.admin_insights(int) to authenticated;

create or replace function public.track_report(p_ref bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.id,
    'ref_no', r.ref_no,
    'title', case when r.status = 'rejected' then null else r.title end,
    'location_text', case when r.status = 'rejected' then null else r.location_text end,
    'category', r.category,
    'status', r.status,
    'created_at', r.created_at,
    'updated_at', r.updated_at,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'status', h.new_status,
        'at', h.created_at,
        'note', case when r.status = 'rejected' then null else h.note end
      ) order by h.created_at)
      from public.report_status_history h
      where h.report_id = r.id
    ), '[]'::jsonb)
  )
  from public.reports r
  where r.ref_no = p_ref;
$$;

revoke all on function public.track_report(bigint) from public, anon, authenticated;
grant execute on function public.track_report(bigint) to anon, authenticated;
