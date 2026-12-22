alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('status', 'comment', 'account', 'nearby', 'resolution', 'reopen', 'duplicate', 'community'));

alter table public.community_messages add column if not exists image_path text;
alter table public.community_messages add column if not exists edited_at timestamptz;
alter table public.community_messages add column if not exists report_id uuid references public.reports (id) on delete set null;
alter table public.community_messages drop constraint if exists community_messages_image_path_check;
alter table public.community_messages add constraint community_messages_image_path_check
  check (image_path is null or (char_length(image_path) <= 200
         and image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm)$'));
alter table public.community_messages drop constraint if exists community_messages_main_only_check;
alter table public.community_messages add constraint community_messages_main_only_check
  check (parent_id is null or report_id is null);
create index if not exists community_messages_report_idx on public.community_messages (report_id) where report_id is not null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-images', 'community-images', true, 26214400, array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict (id) do update
  set public = true,
      file_size_limit = 26214400,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/webm'];

drop policy if exists "community_images_insert_own" on storage.objects;
create policy "community_images_insert_own" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'community-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.is_blocked()
  );

drop policy if exists "community_images_delete_own" on storage.objects;
create policy "community_images_delete_own" on storage.objects for delete to authenticated
  using ( bucket_id = 'community-images' and (storage.foldername(name))[1] = (select auth.uid())::text );

drop policy if exists "community_images_delete_admin" on storage.objects;
create policy "community_images_delete_admin" on storage.objects for delete to authenticated
  using ( bucket_id = 'community-images' and public.is_admin() );

create table if not exists public.community_mutes (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  muted_user_id uuid not null references auth.users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, muted_user_id),
  check (user_id <> muted_user_id)
);
revoke all on public.community_mutes from anon, authenticated;
grant select, delete on public.community_mutes to authenticated;
alter table public.community_mutes enable row level security;
alter table public.community_mutes force row level security;
drop policy if exists "cmu_select_own" on public.community_mutes;
create policy "cmu_select_own" on public.community_mutes for select to authenticated
  using ( (select auth.uid()) = user_id );
drop policy if exists "cmu_delete_own" on public.community_mutes;
create policy "cmu_delete_own" on public.community_mutes for delete to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "cm_insert_own" on public.community_messages;
drop policy if exists "cv_insert_own" on public.community_votes;
drop policy if exists "cf_insert_own" on public.community_message_flags;
drop policy if exists "cu_insert_own" on public.community_upvotes;
drop view if exists public.community_feed;

create view public.community_feed as
select
  m.id,
  m.division,
  m.category,
  m.parent_id,
  m.body,
  m.pinned,
  m.created_at,
  m.edited_at,
  m.image_path,
  m.report_id,
  pr_rep.ref_no as report_ref,
  pr_rep.title as report_title,
  pr_rep.category as report_category,
  pr_rep.status as report_status,
  public.short_name(pr.full_name) as author_name,
  coalesce(pr.role = 'admin', false) as is_official,
  coalesce(m.user_id = (select auth.uid()), false) as is_mine,
  exists (select 1 from public.community_mutes mu where mu.user_id = (select auth.uid()) and mu.muted_user_id = m.user_id) as is_muted_author,
  (select count(*) from public.community_upvotes u where u.message_id = m.id)::int as upvotes,
  exists (select 1 from public.community_upvotes u where u.message_id = m.id and u.user_id = (select auth.uid())) as i_upvoted,
  (select count(*) from public.community_votes v where v.message_id = m.id and v.value = 1)::int as likes,
  (select count(*) from public.community_votes v where v.message_id = m.id and v.value = -1)::int as dislikes,
  coalesce((select v.value from public.community_votes v where v.message_id = m.id and v.user_id = (select auth.uid())), 0)::int as my_vote,
  (select count(*) from public.community_messages r where r.parent_id = m.id and r.status = 'visible')::int as reply_count
from public.community_messages m
join public.profiles pr on pr.id = m.user_id
left join public.public_reports pr_rep on pr_rep.id = m.report_id
where m.status = 'visible'
  and (m.parent_id is null
       or exists (select 1 from public.community_messages p where p.id = m.parent_id and p.status = 'visible'));

revoke all on public.community_feed from public, anon, authenticated;
grant select on public.community_feed to anon, authenticated;

revoke insert on public.community_messages from authenticated;
grant insert (division, category, parent_id, body, image_path, report_id) on public.community_messages to authenticated;
grant update (body) on public.community_messages to authenticated;

create policy "cm_insert_own" on public.community_messages for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'visible'
    and not pinned
    and not public.is_blocked()
    and (parent_id is null or exists (select 1 from public.community_feed f where f.id = community_messages.parent_id))
    and (image_path is null or split_part(image_path, '/', 1) = (select auth.uid())::text)
    and (report_id is null or exists (select 1 from public.public_reports p where p.id = community_messages.report_id))
  );

drop policy if exists "cm_update_own" on public.community_messages;
create policy "cm_update_own" on public.community_messages for update to authenticated
  using ( (select auth.uid()) = user_id and status = 'visible' and not public.is_blocked() )
  with check ( (select auth.uid()) = user_id and status = 'visible' );

create policy "cv_insert_own" on public.community_votes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
  );

create policy "cf_insert_own" on public.community_message_flags for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
    and not exists (select 1 from public.community_messages m where m.id = message_id and m.user_id = (select auth.uid()))
  );

create policy "cu_insert_own" on public.community_upvotes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
    and not exists (select 1 from public.community_messages m where m.id = message_id and m.user_id = (select auth.uid()))
  );

create or replace function public.community_edit_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.body is distinct from old.body then
    if old.created_at < now() - interval '15 minutes' then
      raise exception 'Messages can only be edited for 15 minutes' using errcode = 'P0001';
    end if;
    new.edited_at := now();
  end if;
  return new;
end;
$$;
revoke all on function public.community_edit_guard() from public, anon, authenticated;
drop trigger if exists community_messages_edit_guard on public.community_messages;
create trigger community_messages_edit_guard before update of body on public.community_messages
  for each row execute function public.community_edit_guard();

create or replace function public.notify_community_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_user uuid;
  v_name text;
begin
  if new.parent_id is null then
    return new;
  end if;
  select user_id into v_parent_user from public.community_messages where id = new.parent_id;
  if v_parent_user is null or v_parent_user = new.user_id then
    return new;
  end if;
  select public.short_name(full_name) into v_name from public.profiles where id = new.user_id;
  perform public.add_notification(
    v_parent_user, null, 'community',
    coalesce(v_name, 'Someone') || ' replied to your message',
    left(new.body, 200),
    jsonb_build_object('message_id', new.parent_id, 'event', 'reply')
  );
  return new;
end;
$$;
revoke all on function public.notify_community_reply() from public, anon, authenticated;
drop trigger if exists community_messages_notify_reply on public.community_messages;
create trigger community_messages_notify_reply after insert on public.community_messages
  for each row execute function public.notify_community_reply();

create or replace function public.community_mute_author(p_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  if (select auth.uid()) is null or public.is_blocked() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select user_id into v_author from public.community_messages where id = p_message and status = 'visible';
  if v_author is null then
    raise exception 'Content not found' using errcode = 'P0002';
  end if;
  if v_author = (select auth.uid()) then
    raise exception 'You cannot mute yourself' using errcode = '22023';
  end if;
  insert into public.community_mutes (user_id, muted_user_id) values ((select auth.uid()), v_author)
  on conflict do nothing;
end;
$$;
revoke all on function public.community_mute_author(uuid) from public, anon, authenticated;
grant execute on function public.community_mute_author(uuid) to authenticated;

create or replace function public.community_unmute_all()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if (select auth.uid()) is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  delete from public.community_mutes where user_id = (select auth.uid());
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.community_unmute_all() from public, anon, authenticated;
grant execute on function public.community_unmute_all() to authenticated;

create or replace function public.admin_pin_message(p_message uuid, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.community_messages;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select * into m from public.community_messages where id = p_message for update;
  if not found then
    raise exception 'Content not found' using errcode = 'P0002';
  end if;
  if m.parent_id is not null then
    raise exception 'Only a main message can be pinned' using errcode = '22023';
  end if;
  if coalesce(p_pinned, false) then
    if m.status <> 'visible' then
      raise exception 'Restore this message before pinning it' using errcode = '22023';
    end if;
    if not m.pinned and (select count(*) from public.community_messages where pinned) >= 3 then
      raise exception 'At most 3 pinned messages are allowed' using errcode = '22023';
    end if;
    update public.community_messages set pinned = true, pinned_at = now() where id = p_message;
    perform public.log_admin_action('pin_message', 'community', p_message::text, 'Pinned a message (' || public.community_tag_text(m.division, m.category) || '): ' || left(m.body, 60));
    if m.user_id <> (select auth.uid()) then
      perform public.add_notification(m.user_id, null, 'community', 'Your message was pinned', left(m.body, 200),
        jsonb_build_object('message_id', p_message, 'event', 'pin'));
    end if;
  else
    update public.community_messages set pinned = false, pinned_at = null where id = p_message;
    perform public.log_admin_action('unpin_message', 'community', p_message::text, 'Unpinned a message (' || public.community_tag_text(m.division, m.category) || '): ' || left(m.body, 60));
  end if;
end;
$$;
revoke all on function public.admin_pin_message(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_pin_message(uuid, boolean) to authenticated;

create or replace function public.admin_set_message_hidden(p_message uuid, p_hidden boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  m public.community_messages;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if coalesce(p_hidden, false) and (v_reason is null or char_length(v_reason) < 5) then
    raise exception 'A reason is required to hide content' using errcode = '22023';
  end if;
  if v_reason is not null and char_length(v_reason) > 300 then
    raise exception 'Reason is too long' using errcode = '22023';
  end if;
  select * into m from public.community_messages where id = p_message for update;
  if not found then
    raise exception 'Content not found' using errcode = 'P0002';
  end if;
  if coalesce(p_hidden, false) then
    update public.community_messages set status = 'hidden', pinned = false, pinned_at = null where id = p_message;
    perform public.log_admin_action('hide_message', 'community', p_message::text, 'Hid a message "' || left(m.body, 50) || '": ' || v_reason);
    if m.user_id <> (select auth.uid()) then
      perform public.add_notification(m.user_id, null, 'community', 'A moderator hid your message', 'Reason: ' || v_reason,
        jsonb_build_object('event', 'hidden'));
    end if;
  else
    update public.community_messages set status = 'visible' where id = p_message;
    delete from public.community_message_flags where message_id = p_message;
    perform public.log_admin_action('restore_message', 'community', p_message::text, 'Restored a message: ' || left(m.body, 60));
  end if;
end;
$$;
revoke all on function public.admin_set_message_hidden(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_set_message_hidden(uuid, boolean, text) to authenticated;

create or replace function public.trending_reports(p_limit int default 10)
returns table (id uuid, score int)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         (
           (select count(*) from public.report_votes v where v.report_id = p.id and v.created_at > now() - interval '7 days') * 2
           + (select count(*) from public.report_comments c where c.report_id = p.id and c.status = 'visible' and c.created_at > now() - interval '7 days') * 3
           + (select count(*) from public.report_votes v where v.report_id = p.id)
         )::int as score
  from public.public_reports p
  where p.status in ('pending', 'verified', 'in_progress')
  order by score desc, p.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50)
$$;
revoke all on function public.trending_reports(int) from public, anon, authenticated;
grant execute on function public.trending_reports(int) to anon, authenticated;

create or replace function public.admin_hotspots(p_days int default 7, p_min int default 3)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days int := least(greatest(coalesce(p_days, 7), 1), 90);
  v_min int := least(greatest(coalesce(p_min, 3), 2), 50);
  v_rows jsonb;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.reports desc, x.latest desc), '[]'::jsonb) into v_rows
  from (
    select r.district, r.division, r.category,
           count(*)::int as reports,
           max(r.created_at) as latest,
           min(r.created_at) as earliest
    from public.reports r
    where r.status in ('pending', 'verified', 'in_progress')
      and r.created_at > now() - make_interval(days => v_days)
      and r.district is not null
    group by r.district, r.division, r.category
    having count(*) >= v_min
    order by count(*) desc
    limit 20
  ) x;
  return jsonb_build_object('days', v_days, 'min', v_min, 'rows', v_rows);
end;
$$;
revoke all on function public.admin_hotspots(int, int) from public, anon, authenticated;
grant execute on function public.admin_hotspots(int, int) to authenticated;

create table if not exists public.report_photos (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.reports (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path       text not null check (char_length(path) <= 200 and path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  position   smallint not null check (position between 1 and 3),
  created_at timestamptz not null default now(),
  unique (report_id, position),
  unique (path)
);
create index if not exists report_photos_report_idx on public.report_photos (report_id, position);

revoke all on public.report_photos from anon, authenticated;
grant select on public.report_photos to anon, authenticated;
grant insert (report_id, path, position) on public.report_photos to authenticated;
grant delete on public.report_photos to authenticated;
alter table public.report_photos enable row level security;
alter table public.report_photos force row level security;

drop policy if exists "rp_select" on public.report_photos;
drop policy if exists "rp_select_public" on public.report_photos;
create policy "rp_select_public" on public.report_photos for select to anon
  using ( exists (select 1 from public.public_reports p where p.id = report_photos.report_id) );
drop policy if exists "rp_select_signed_in" on public.report_photos;
create policy "rp_select_signed_in" on public.report_photos for select to authenticated
  using (
    (select auth.uid()) = user_id
    or public.is_admin()
    or exists (select 1 from public.public_reports p where p.id = report_photos.report_id)
  );

drop policy if exists "rp_insert_own" on public.report_photos;
create policy "rp_insert_own" on public.report_photos for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and split_part(path, '/', 1) = (select auth.uid())::text
    and exists (select 1 from public.reports r where r.id = report_photos.report_id and r.user_id = (select auth.uid()))
  );

drop policy if exists "rp_delete_own" on public.report_photos;
create policy "rp_delete_own" on public.report_photos for delete to authenticated
  using ( (select auth.uid()) = user_id or public.is_admin() );

drop policy if exists "report_images_select_public" on storage.objects;
create policy "report_images_select_public" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'report-images'
    and (
      exists (
        select 1 from public.public_reports p
        where p.image_path = storage.objects.name or p.after_image_path = storage.objects.name
      )
      or exists (
        select 1 from public.report_photos rp
        join public.public_reports p on p.id = rp.report_id
        where rp.path = storage.objects.name
      )
    )
  );
