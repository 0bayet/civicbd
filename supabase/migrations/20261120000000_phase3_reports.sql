create table if not exists public.reports (
  id            uuid primary key default gen_random_uuid(),
  ref_no        bigint generated always as identity unique,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 8 and 90),
  description   text not null check (char_length(btrim(description)) between 20 and 1000),
  category      text not null check (category in ('roads','waste','drainage','streetlight','infrastructure','water','other')),
  location_text text not null check (char_length(btrim(location_text)) between 5 and 120),
  latitude      numeric(9,6) check (latitude  between 20.5 and 26.8),
  longitude     numeric(9,6) check (longitude between 88.0 and 92.8),
  notes         text check (notes is null or char_length(notes) <= 400),
  image_path    text check (image_path is null or (char_length(image_path) <= 200 and image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$')),
  status        text not null default 'pending' check (status in ('pending','verified','in_progress','resolved','rejected')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint reports_coords_together check ((latitude is null) = (longitude is null))
);

comment on table public.reports is 'Citizen reports. Not an official government submission.';

create index if not exists reports_user_created_idx on public.reports (user_id, created_at desc);
create index if not exists reports_created_idx      on public.reports (created_at desc);

create table if not exists public.report_status_history (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.reports (id) on delete cascade,
  old_status text,
  new_status text not null check (new_status in ('pending','verified','in_progress','resolved','rejected')),
  changed_by uuid references auth.users (id) on delete set null,
  note       text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists report_history_report_idx on public.report_status_history (report_id, created_at);

revoke all on public.reports               from anon, authenticated;
revoke all on public.report_status_history from anon, authenticated;

grant select on public.reports               to authenticated;
grant select on public.report_status_history to authenticated;

grant insert (title, description, category, location_text, latitude, longitude, notes, image_path)
  on public.reports to authenticated;

alter table public.reports               enable row level security;
alter table public.reports               force row level security;
alter table public.report_status_history enable row level security;
alter table public.report_status_history force row level security;

drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own"
  on public.reports for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own"
  on public.reports for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and (image_path is null or image_path like (select auth.uid())::text || '/%')
  );

drop policy if exists "report_history_select_own" on public.report_status_history;
create policy "report_history_select_own"
  on public.report_status_history for select to authenticated
  using ( exists (
    select 1 from public.reports r
    where r.id = report_id and r.user_id = (select auth.uid())
  ));

drop trigger if exists reports_set_updated_at on public.reports;
create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

create or replace function public.limit_report_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.reports
      where user_id = new.user_id and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'Daily report limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists reports_limit_rate on public.reports;
create trigger reports_limit_rate
  before insert on public.reports
  for each row execute function public.limit_report_rate();

create or replace function public.log_report_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.report_status_history (report_id, old_status, new_status, changed_by)
    values (new.id, null, new.status, new.user_id);
  elsif new.status is distinct from old.status then
    insert into public.report_status_history (report_id, old_status, new_status, changed_by)
    values (new.id, old.status, new.status, (select auth.uid()));
  end if;
  return new;
end;
$$;

revoke all on function public.log_report_status() from public, anon, authenticated;

drop trigger if exists reports_log_status on public.reports;
create trigger reports_log_status
  after insert or update of status on public.reports
  for each row execute function public.log_report_status();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-images', 'report-images', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "report_images_insert_own" on storage.objects;
create policy "report_images_insert_own"
  on storage.objects for insert to authenticated
  with check ( bucket_id = 'report-images' and (storage.foldername(name))[1] = (select auth.uid())::text );

drop policy if exists "report_images_select_own" on storage.objects;
create policy "report_images_select_own"
  on storage.objects for select to authenticated
  using ( bucket_id = 'report-images' and (storage.foldername(name))[1] = (select auth.uid())::text );

drop policy if exists "report_images_delete_own" on storage.objects;
create policy "report_images_delete_own"
  on storage.objects for delete to authenticated
  using ( bucket_id = 'report-images' and (storage.foldername(name))[1] = (select auth.uid())::text );
