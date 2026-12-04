alter table public.reports add column if not exists after_image_path text;
alter table public.reports drop constraint if exists reports_after_image_path_check;
alter table public.reports add constraint reports_after_image_path_check
  check (after_image_path is null or (char_length(after_image_path) <= 200
         and after_image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'));

create table if not exists public.report_votes (
  report_id  uuid not null references public.reports (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);
create index if not exists report_votes_user_idx on public.report_votes (user_id);

revoke all on public.report_votes from anon, authenticated;
grant select on public.report_votes to authenticated;
grant insert (report_id) on public.report_votes to authenticated;
grant delete on public.report_votes to authenticated;

alter table public.report_votes enable row level security;
alter table public.report_votes force row level security;

drop policy if exists "votes_select_own" on public.report_votes;
create policy "votes_select_own" on public.report_votes for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "votes_delete_own" on public.report_votes;
create policy "votes_delete_own" on public.report_votes for delete to authenticated
  using ( (select auth.uid()) = user_id );

create or replace view public.public_reports as
select
  r.id,
  r.ref_no,
  r.title,
  r.description,
  r.category,
  r.status,
  r.location_text,
  r.latitude,
  r.longitude,
  r.image_path,
  r.after_image_path,
  r.created_at,
  r.updated_at,
  (select count(*) from public.report_votes v where v.report_id = r.id)::int as supporters
from public.reports r
where r.status <> 'rejected';

revoke all on public.public_reports from public, anon, authenticated;
grant select on public.public_reports to anon, authenticated;

drop policy if exists "votes_insert_own" on public.report_votes;
create policy "votes_insert_own" on public.report_votes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.public_reports p where p.id = report_id)
  );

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
      select jsonb_agg(jsonb_build_object('status', h.new_status, 'at', h.created_at, 'note', h.note) order by h.created_at)
      from public.report_status_history h
      where h.report_id = r.id
    ), '[]'::jsonb)
  )
  from public.reports r
  where r.ref_no = p_ref;
$$;

revoke all on function public.track_report(bigint) from public, anon, authenticated;
grant execute on function public.track_report(bigint) to anon, authenticated;

create or replace function public.top_contributors(p_limit int default 5)
returns table (display_name text, area text, verified_count int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when btrim(coalesce(p.full_name, '')) = '' then 'CivicBD member'
      when array_length(regexp_split_to_array(btrim(p.full_name), '\s+'), 1) = 1 then btrim(p.full_name)
      else (regexp_split_to_array(btrim(p.full_name), '\s+'))[1] || ' '
           || left((regexp_split_to_array(btrim(p.full_name), '\s+'))[array_length(regexp_split_to_array(btrim(p.full_name), '\s+'), 1)], 1) || '.'
    end as display_name,
    (array_agg(r.location_text order by r.created_at desc))[1] as area,
    count(*)::int as verified_count
  from public.reports r
  join public.profiles p on p.id = r.user_id
  where r.status in ('verified', 'in_progress', 'resolved')
  group by r.user_id, p.full_name
  order by count(*) desc, max(r.created_at) desc
  limit least(greatest(coalesce(p_limit, 5), 1), 20);
$$;

revoke all on function public.top_contributors(int) from public, anon, authenticated;
grant execute on function public.top_contributors(int) to anon, authenticated;

drop policy if exists "report_images_select_public" on storage.objects;
create policy "report_images_select_public" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'report-images'
    and exists (
      select 1 from public.public_reports p
      where p.image_path = storage.objects.name or p.after_image_path = storage.objects.name
    )
  );
