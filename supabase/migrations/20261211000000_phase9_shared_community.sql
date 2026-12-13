alter table public.community_messages alter column division drop not null;
alter table public.community_messages drop constraint if exists community_messages_division_check;
alter table public.community_messages drop constraint if exists community_messages_tags_check;
alter table public.community_messages drop constraint if exists community_messages_reply_tags_check;
update public.community_messages set division = null where parent_id is not null;
alter table public.community_messages add constraint community_messages_division_check
  check (division is null or division in ('dhaka','chattogram','rajshahi','khulna','barishal','sylhet','rangpur','mymensingh'));
alter table public.community_messages add column if not exists category text;
alter table public.community_messages drop constraint if exists community_messages_category_check;
alter table public.community_messages add constraint community_messages_category_check
  check (category is null or category in ('roads','waste','drainage','streetlight','infrastructure','water','other'));
alter table public.community_messages add constraint community_messages_reply_tags_check
  check (parent_id is null or (division is null and category is null));

create index if not exists community_messages_recent_idx on public.community_messages (created_at desc) where parent_id is null;
create index if not exists community_messages_division_idx on public.community_messages (division, created_at desc) where parent_id is null;
create index if not exists community_messages_category_idx on public.community_messages (category, created_at desc) where parent_id is null;

create table if not exists public.community_upvotes (
  message_id uuid not null references public.community_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
revoke all on public.community_upvotes from anon, authenticated;
grant select on public.community_upvotes to authenticated;
grant insert (message_id) on public.community_upvotes to authenticated;
grant delete on public.community_upvotes to authenticated;
alter table public.community_upvotes enable row level security;
alter table public.community_upvotes force row level security;

revoke insert on public.community_messages from authenticated;
grant insert (division, category, parent_id, body) on public.community_messages to authenticated;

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
  public.short_name(pr.full_name) as author_name,
  coalesce(pr.role = 'admin', false) as is_official,
  coalesce(m.user_id = (select auth.uid()), false) as is_mine,
  (select count(*) from public.community_upvotes u where u.message_id = m.id)::int as upvotes,
  exists (select 1 from public.community_upvotes u where u.message_id = m.id and u.user_id = (select auth.uid())) as i_upvoted,
  (select count(*) from public.community_votes v where v.message_id = m.id and v.value = 1)::int as likes,
  (select count(*) from public.community_votes v where v.message_id = m.id and v.value = -1)::int as dislikes,
  coalesce((select v.value from public.community_votes v where v.message_id = m.id and v.user_id = (select auth.uid())), 0)::int as my_vote,
  (select count(*) from public.community_messages r where r.parent_id = m.id and r.status = 'visible')::int as reply_count
from public.community_messages m
join public.profiles pr on pr.id = m.user_id
where m.status = 'visible'
  and (m.parent_id is null
       or exists (select 1 from public.community_messages p where p.id = m.parent_id and p.status = 'visible'));

revoke all on public.community_feed from public, anon, authenticated;
grant select on public.community_feed to anon, authenticated;

create policy "cm_insert_own" on public.community_messages for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'visible'
    and not pinned
    and not public.is_blocked()
    and (parent_id is null or exists (select 1 from public.community_feed f where f.id = community_messages.parent_id))
  );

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

drop policy if exists "cu_select_own" on public.community_upvotes;
create policy "cu_select_own" on public.community_upvotes for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "cu_insert_own" on public.community_upvotes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
    and not exists (select 1 from public.community_messages m where m.id = message_id and m.user_id = (select auth.uid()))
  );

drop policy if exists "cu_delete_own" on public.community_upvotes;
create policy "cu_delete_own" on public.community_upvotes for delete to authenticated
  using ( (select auth.uid()) = user_id );

create or replace function public.check_community_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent public.community_messages;
begin
  if new.parent_id is not null then
    select * into v_parent from public.community_messages where id = new.parent_id;
    if not found or v_parent.status <> 'visible' then
      raise exception 'The message you are replying to is not available' using errcode = 'P0001';
    end if;
    if v_parent.parent_id is not null then
      raise exception 'You can only reply to a main message' using errcode = 'P0001';
    end if;
  end if;
  if (select count(*) from public.community_messages
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'You are sending messages too fast. Please wait a little' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.community_messages
             where user_id = new.user_id
               and lower(btrim(body)) = lower(btrim(new.body))
               and created_at > now() - interval '1 hour') then
    raise exception 'You already sent this message' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.check_community_message() from public, anon, authenticated;

drop function if exists public.community_division_stats();

create or replace function public.community_tag_text(p_division text, p_category text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(concat_ws(' / ', p_division, p_category), ''), 'no tag')
$$;
revoke all on function public.community_tag_text(text, text) from public, anon, authenticated;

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
  else
    update public.community_messages set status = 'visible' where id = p_message;
    delete from public.community_message_flags where message_id = p_message;
    perform public.log_admin_action('restore_message', 'community', p_message::text, 'Restored a message: ' || left(m.body, 60));
  end if;
end;
$$;
revoke all on function public.admin_set_message_hidden(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_set_message_hidden(uuid, boolean, text) to authenticated;

create or replace function public.admin_delete_message(p_message uuid, p_reason text)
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
  if v_reason is null or char_length(v_reason) < 5 then
    raise exception 'A reason is required to delete content' using errcode = '22023';
  end if;
  if char_length(v_reason) > 300 then
    raise exception 'Reason is too long' using errcode = '22023';
  end if;
  select * into m from public.community_messages where id = p_message for update;
  if not found then
    raise exception 'Content not found' using errcode = 'P0002';
  end if;
  delete from public.community_messages where id = p_message;
  perform public.log_admin_action('delete_message', 'community', p_message::text, 'Deleted a message "' || left(m.body, 50) || '": ' || v_reason);
end;
$$;
revoke all on function public.admin_delete_message(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_delete_message(uuid, text) to authenticated;

create or replace function public.admin_community_queue(p_filter text default 'flagged', p_limit int default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_rows jsonb;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_filter is null or p_filter not in ('flagged', 'hidden', 'pinned', 'recent') then
    raise exception 'Unknown filter' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.created_at desc), '[]'::jsonb) into v_rows
  from (
    select m.id, m.division, m.category, m.parent_id, left(m.body, 400) as body, m.status, m.pinned, m.user_id,
           public.short_name(pr.full_name) as author, m.created_at,
           (select count(*)::int from public.community_message_flags f where f.message_id = m.id) as flags,
           (select count(*)::int from public.community_upvotes u where u.message_id = m.id) as upvotes
    from public.community_messages m
    join public.profiles pr on pr.id = m.user_id
    where p_filter = 'recent'
       or (p_filter = 'hidden' and m.status = 'hidden')
       or (p_filter = 'pinned' and m.pinned)
       or (p_filter = 'flagged' and exists (select 1 from public.community_message_flags f where f.message_id = m.id))
    order by m.created_at desc
    limit v_limit
  ) x;
  return v_rows;
end;
$$; //stop here//
revoke all on function public.admin_community_queue(text, int) from public, anon, authenticated;
grant execute on function public.admin_community_queue(text, int) to authenticated;
