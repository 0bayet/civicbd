alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists is_blocked boolean not null default false;
alter table public.profiles add column if not exists blocked_reason text;
alter table public.profiles add column if not exists blocked_at timestamptz;
alter table public.profiles drop constraint if exists profiles_blocked_reason_check;
alter table public.profiles add constraint profiles_blocked_reason_check
  check (blocked_reason is null or char_length(blocked_reason) <= 300);

update public.profiles p set email = u.email
from auth.users u
where u.id = p.id and p.email is distinct from u.email;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, email)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 100),
    'user',
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id and email is distinct from new.email;
  return new;
end;
$$;
revoke all on function public.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_profile_email();

create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
      raise exception 'id and created_at cannot be changed from the API' using errcode = '42501';
    end if;
    if new.role is distinct from old.role
       and not (coalesce(current_setting('civicbd.role_change', true), '') = 'on' and public.is_admin()) then
      raise exception 'role cannot be changed from the API' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.is_blocked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_blocked from public.profiles p where p.id = (select auth.uid())), false);
$$;
revoke all on function public.is_blocked() from public, anon, authenticated;
grant execute on function public.is_blocked() to authenticated;

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own"
  on public.reports for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and not public.is_blocked()
    and (image_path is null or image_path like (select auth.uid())::text || '/%')
  );

drop policy if exists "votes_insert_own" on public.report_votes;
create policy "votes_insert_own" on public.report_votes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.public_reports p where p.id = report_id)
  );

drop policy if exists "report_images_insert_own" on storage.objects;
create policy "report_images_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'report-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.is_blocked()
  );

drop policy if exists "report_images_delete_admin" on storage.objects;
create policy "report_images_delete_admin" on storage.objects for delete to authenticated
  using ( bucket_id = 'report-images' and public.is_admin() );

create table if not exists public.admin_audit_log (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid references auth.users (id) on delete set null,
  action      text not null check (char_length(action) <= 60),
  target_type text not null check (char_length(target_type) <= 30),
  target_id   text check (target_id is null or char_length(target_id) <= 60),
  summary     text not null check (char_length(summary) <= 400),
  created_at  timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on public.admin_audit_log (created_at desc);

revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

alter table public.admin_audit_log enable row level security;
alter table public.admin_audit_log force row level security;

drop policy if exists "audit_select_admin" on public.admin_audit_log;
create policy "audit_select_admin" on public.admin_audit_log for select to authenticated
  using ( public.is_admin() );

create or replace function public.log_admin_action(p_action text, p_target_type text, p_target_id text, p_summary text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, summary)
  values ((select auth.uid()), p_action, p_target_type, p_target_id, left(p_summary, 400));
$$;
revoke all on function public.log_admin_action(text, text, text, text) from public, anon, authenticated;

create or replace function public.audit_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref bigint;
begin
  if new.old_status is not null
     and new.changed_by is not null
     and exists (select 1 from public.profiles p where p.id = new.changed_by and p.role = 'admin') then
    select ref_no into v_ref from public.reports where id = new.report_id;
    insert into public.admin_audit_log (admin_id, action, target_type, target_id, summary)
    values (
      new.changed_by,
      'status_change',
      'report',
      new.report_id::text,
      left('CBD-' || lpad(coalesce(v_ref, 0)::text, 5, '0') || ': ' || new.old_status || ' to ' || new.new_status
           || coalesce(' (' || new.note || ')', ''), 400)
    );
  end if;
  return new;
end;
$$;
revoke all on function public.audit_status_change() from public, anon, authenticated;

drop trigger if exists report_history_audit on public.report_status_history;
create trigger report_history_audit
  after insert on public.report_status_history
  for each row execute function public.audit_status_change();

create or replace function public.admin_set_user_blocked(p_user uuid, p_blocked boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_role text;
  v_name text;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'You cannot block yourself' using errcode = '22023';
  end if;
  select role, full_name into v_role, v_name from public.profiles where id = p_user for update;
  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
  if p_blocked then
    if v_role = 'admin' then
      raise exception 'Remove the administrator role before blocking this user' using errcode = '22023';
    end if;
    if v_reason is null or char_length(v_reason) < 5 then
      raise exception 'A reason is required to block a user' using errcode = '22023';
    end if;
    if char_length(v_reason) > 300 then
      raise exception 'Reason is too long' using errcode = '22023';
    end if;
    update public.profiles set is_blocked = true, blocked_reason = v_reason, blocked_at = now() where id = p_user;
    perform public.log_admin_action('block_user', 'user', p_user::text, 'Blocked ' || coalesce(nullif(v_name, ''), 'a user') || ': ' || v_reason);
  else
    update public.profiles set is_blocked = false, blocked_reason = null, blocked_at = null where id = p_user;
    perform public.log_admin_action('unblock_user', 'user', p_user::text, 'Unblocked ' || coalesce(nullif(v_name, ''), 'a user'));
  end if;
end;
$$;
revoke all on function public.admin_set_user_blocked(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_set_user_blocked(uuid, boolean, text) to authenticated;

create or replace function public.admin_set_user_role(p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_blocked boolean;
  v_name text;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('user', 'admin') then
    raise exception 'Unknown role' using errcode = '22023';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'You cannot change your own role' using errcode = '22023';
  end if;
  select role, is_blocked, full_name into v_old, v_blocked, v_name from public.profiles where id = p_user for update;
  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
  if v_old = p_role then
    raise exception 'The user already has this role' using errcode = '22023';
  end if;
  if p_role = 'admin' and v_blocked then
    raise exception 'Unblock this user before making them an administrator' using errcode = '22023';
  end if;
  perform set_config('civicbd.role_change', 'on', true);
  update public.profiles set role = p_role where id = p_user;
  perform set_config('civicbd.role_change', '', true);
  perform public.log_admin_action('change_role', 'user', p_user::text,
    coalesce(nullif(v_name, ''), 'A user') || ': ' || v_old || ' to ' || p_role);
end;
$$;
revoke all on function public.admin_set_user_role(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

create or replace function public.admin_delete_report(p_report_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  r public.reports;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 5 then
    raise exception 'A reason is required to delete a report' using errcode = '22023';
  end if;
  if char_length(v_reason) > 300 then
    raise exception 'Reason is too long' using errcode = '22023';
  end if;
  select * into r from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  delete from public.reports where id = p_report_id;
  perform public.log_admin_action('delete_report', 'report', p_report_id::text,
    'Deleted CBD-' || lpad(r.ref_no::text, 5, '0') || ' "' || left(r.title, 80) || '": ' || v_reason);
  return jsonb_build_object('image_path', r.image_path, 'after_image_path', r.after_image_path);
end;
$$;
revoke all on function public.admin_delete_report(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_delete_report(uuid, text) to authenticated;

create or replace function public.admin_update_report(
  p_report_id uuid,
  p_title text,
  p_description text,
  p_category text,
  p_location_text text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports;
  v_title text := btrim(coalesce(p_title, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_location text := btrim(coalesce(p_location_text, ''));
  v_changed text[] := '{}';
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select * into r from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  if r.title is distinct from v_title then v_changed := array_append(v_changed, 'title'); end if;
  if r.description is distinct from v_description then v_changed := array_append(v_changed, 'description'); end if;
  if r.category is distinct from p_category then v_changed := array_append(v_changed, 'category'); end if;
  if r.location_text is distinct from v_location then v_changed := array_append(v_changed, 'location'); end if;
  if array_length(v_changed, 1) is null then
    raise exception 'Nothing was changed' using errcode = '22023';
  end if;
  update public.reports
     set title = v_title, description = v_description, category = p_category, location_text = v_location
   where id = p_report_id;
  perform public.log_admin_action('edit_report', 'report', p_report_id::text,
    'Edited CBD-' || lpad(r.ref_no::text, 5, '0') || ' (' || array_to_string(v_changed, ', ') || ')');
end;
$$;
revoke all on function public.admin_update_report(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_update_report(uuid, text, text, text, text) to authenticated;

create or replace function public.admin_remove_photo(p_report_id uuid, p_which text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports;
  v_path text;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_which is null or p_which not in ('before', 'after') then
    raise exception 'Unknown photo' using errcode = '22023';
  end if;
  select * into r from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  v_path := case when p_which = 'before' then r.image_path else r.after_image_path end;
  if v_path is null then
    raise exception 'This report has no such photo' using errcode = '22023';
  end if;
  if p_which = 'before' then
    update public.reports set image_path = null where id = p_report_id;
  else
    update public.reports set after_image_path = null where id = p_report_id;
  end if;
  perform public.log_admin_action('remove_photo', 'report', p_report_id::text,
    'Removed the ' || p_which || ' photo of CBD-' || lpad(r.ref_no::text, 5, '0'));
  return v_path;
end;
$$;
revoke all on function public.admin_remove_photo(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_remove_photo(uuid, text) to authenticated;

create or replace function public.admin_bulk_set_status(p_ids uuid[], p_status text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_old text;
  v_changed int := 0;
  v_skipped int := 0;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'Select at least one report' using errcode = '22023';
  end if;
  if array_length(p_ids, 1) > 50 then
    raise exception 'Select at most 50 reports at a time' using errcode = '22023';
  end if;
  if p_status is null or p_status not in ('pending','verified','in_progress','resolved','rejected') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;
  foreach v_id in array (select array(select distinct unnest(p_ids))) loop
    select status into v_old from public.reports where id = v_id;
    if not found or v_old = p_status then
      v_skipped := v_skipped + 1;
    else
      perform public.admin_set_report_status(v_id, p_status, p_note, null);
      v_changed := v_changed + 1;
    end if;
  end loop;
  return jsonb_build_object('changed', v_changed, 'skipped', v_skipped);
end;
$$;
revoke all on function public.admin_bulk_set_status(uuid[], text, text) from public, anon, authenticated;
grant execute on function public.admin_bulk_set_status(uuid[], text, text) to authenticated;

create or replace function public.admin_list_users(
  p_query text default null,
  p_filter text default 'all',
  p_limit int default 50,
  p_offset int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(btrim(coalesce(p_query, '')));
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_total int;
  v_rows jsonb;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_filter is null or p_filter not in ('all', 'admins', 'blocked', 'active') then
    raise exception 'Unknown filter' using errcode = '22023';
  end if;

  select count(*) into v_total
  from public.profiles p
  where (v_q = '' or position(v_q in lower(coalesce(p.full_name, '') || ' ' || coalesce(p.email, ''))) > 0)
    and (p_filter = 'all'
         or (p_filter = 'admins' and p.role = 'admin')
         or (p_filter = 'blocked' and p.is_blocked)
         or (p_filter = 'active' and not p.is_blocked));

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.created_at desc), '[]'::jsonb) into v_rows
  from (
    select p.id, p.full_name, p.email, p.role, p.is_blocked, p.blocked_reason, p.blocked_at, p.created_at,
           (select count(*)::int from public.reports r where r.user_id = p.id) as report_count
    from public.profiles p
    where (v_q = '' or position(v_q in lower(coalesce(p.full_name, '') || ' ' || coalesce(p.email, ''))) > 0)
      and (p_filter = 'all'
           or (p_filter = 'admins' and p.role = 'admin')
           or (p_filter = 'blocked' and p.is_blocked)
           or (p_filter = 'active' and not p.is_blocked))
    order by p.created_at desc
    limit v_limit offset v_offset
  ) x;

  return jsonb_build_object(
    'total', v_total,
    'rows', v_rows,
    'summary', jsonb_build_object(
      'users', (select count(*) from public.profiles),
      'admins', (select count(*) from public.profiles where role = 'admin'),
      'blocked', (select count(*) from public.profiles where is_blocked)
    )
  );
end;
$$;
revoke all on function public.admin_list_users(text, text, int, int) from public, anon, authenticated;
grant execute on function public.admin_list_users(text, text, int, int) to authenticated;
