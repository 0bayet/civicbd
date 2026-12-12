create table if not exists public.community_messages (
  id         uuid primary key default gen_random_uuid(),
  division   text not null check (division in ('dhaka','chattogram','rajshahi','khulna','barishal','sylhet','rangpur','mymensingh')),
  parent_id  uuid references public.community_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 1000 and not public.text_has_link(body)),
  status     text not null default 'visible' check (status in ('visible', 'hidden')),
  pinned     boolean not null default false,
  pinned_at  timestamptz,
  created_at timestamptz not null default now(),
  check (parent_id is null or not pinned)
);
create index if not exists community_messages_feed_idx on public.community_messages (division, created_at desc) where parent_id is null;
create index if not exists community_messages_parent_idx on public.community_messages (parent_id, created_at);
create index if not exists community_messages_user_idx on public.community_messages (user_id, created_at desc);

create table if not exists public.community_reactions (
  message_id uuid not null references public.community_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji      text not null check (emoji in ('👍', '💚', '😂', '😮', '😢', '🙏', '👏', '🔥')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.community_upvotes (
  message_id uuid not null references public.community_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create table if not exists public.community_message_flags (
  message_id uuid not null references public.community_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

revoke all on public.community_messages, public.community_reactions, public.community_upvotes,
  public.community_message_flags from anon, authenticated;

grant select on public.community_messages, public.community_reactions, public.community_upvotes,
  public.community_message_flags to authenticated;
grant insert (division, parent_id, body) on public.community_messages to authenticated;
grant insert (message_id, emoji) on public.community_reactions to authenticated;
grant insert (message_id) on public.community_upvotes to authenticated;
grant insert (message_id) on public.community_message_flags to authenticated;
grant delete on public.community_messages, public.community_reactions, public.community_upvotes to authenticated;

alter table public.community_messages enable row level security;
alter table public.community_messages force row level security;
alter table public.community_reactions enable row level security;
alter table public.community_reactions force row level security;
alter table public.community_upvotes enable row level security;
alter table public.community_upvotes force row level security;
alter table public.community_message_flags enable row level security;
alter table public.community_message_flags force row level security;

create or replace view public.community_feed as
select
  m.id,
  m.division,
  m.parent_id,
  m.body,
  m.pinned,
  m.created_at,
  public.short_name(pr.full_name) as author_name,
  coalesce(pr.role = 'admin', false) as is_official,
  coalesce(m.user_id = (select auth.uid()), false) as is_mine,
  (select count(*) from public.community_upvotes u where u.message_id = m.id)::int as upvotes,
  exists (select 1 from public.community_upvotes u where u.message_id = m.id and u.user_id = (select auth.uid())) as i_upvoted,
  (select count(*) from public.community_messages r where r.parent_id = m.id and r.status = 'visible')::int as reply_count,
  coalesce((select jsonb_object_agg(x.emoji, x.n) from
    (select e.emoji, count(*) as n from public.community_reactions e where e.message_id = m.id group by e.emoji) x), '{}'::jsonb) as reactions,
  coalesce((select array_agg(e.emoji) from public.community_reactions e
    where e.message_id = m.id and e.user_id = (select auth.uid())), '{}'::text[]) as my_reactions
from public.community_messages m
join public.profiles pr on pr.id = m.user_id
where m.status = 'visible'
  and (m.parent_id is null
       or exists (select 1 from public.community_messages p where p.id = m.parent_id and p.status = 'visible'));

revoke all on public.community_feed from public, anon, authenticated;
grant select on public.community_feed to anon, authenticated;

drop policy if exists "cm_select_own_or_admin" on public.community_messages;
create policy "cm_select_own_or_admin" on public.community_messages for select to authenticated
  using ( (select auth.uid()) = user_id or public.is_admin() );

drop policy if exists "cm_insert_own" on public.community_messages;
create policy "cm_insert_own" on public.community_messages for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'visible'
    and not pinned
    and not public.is_blocked()
    and (parent_id is null or exists (select 1 from public.community_feed f where f.id = community_messages.parent_id))
  );

drop policy if exists "cm_delete_own" on public.community_messages;
create policy "cm_delete_own" on public.community_messages for delete to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "cr_select_own" on public.community_reactions;
create policy "cr_select_own" on public.community_reactions for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "cr_insert_own" on public.community_reactions;
create policy "cr_insert_own" on public.community_reactions for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
  );

drop policy if exists "cr_delete_own" on public.community_reactions;
create policy "cr_delete_own" on public.community_reactions for delete to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "cu_select_own" on public.community_upvotes;
create policy "cu_select_own" on public.community_upvotes for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "cu_insert_own" on public.community_upvotes;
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

drop policy if exists "cf_select_own_or_admin" on public.community_message_flags;
create policy "cf_select_own_or_admin" on public.community_message_flags for select to authenticated
  using ( (select auth.uid()) = user_id or public.is_admin() );

drop policy if exists "cf_insert_own" on public.community_message_flags;
create policy "cf_insert_own" on public.community_message_flags for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
    and not exists (select 1 from public.community_messages m where m.id = message_id and m.user_id = (select auth.uid()))
  );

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
    if v_parent.division <> new.division then
      raise exception 'A reply must be in the same division' using errcode = 'P0001';
    end if;
  end if;
  if (select count(*) from public.community_messages
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'You are sending messages too fast. Please wait a little' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.community_messages
             where user_id = new.user_id and division = new.division
               and lower(btrim(body)) = lower(btrim(new.body))
               and created_at > now() - interval '1 hour') then
    raise exception 'You already sent this message' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.check_community_message() from public, anon, authenticated;
drop trigger if exists community_messages_check on public.community_messages;
create trigger community_messages_check before insert on public.community_messages
  for each row execute function public.check_community_message();

create or replace function public.auto_hide_flagged_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.community_message_flags where message_id = new.message_id) >= 3 then
    update public.community_messages set status = 'hidden' where id = new.message_id and status = 'visible';
  end if;
  return new;
end;
$$;
revoke all on function public.auto_hide_flagged_message() from public, anon, authenticated;
drop trigger if exists community_flags_auto_hide on public.community_message_flags;
create trigger community_flags_auto_hide after insert on public.community_message_flags
  for each row execute function public.auto_hide_flagged_message();

create or replace function public.community_division_stats()
returns table (division text, messages int, people int, last_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id,
         count(m.id)::int,
         count(distinct m.user_id) filter (where m.created_at > now() - interval '30 days')::int,
         max(m.created_at)
  from unnest(array['dhaka','chattogram','rajshahi','khulna','barishal','sylhet','rangpur','mymensingh']) as d(id)
  left join public.community_messages m on m.division = d.id and m.status = 'visible'
  group by d.id;
$$;
revoke all on function public.community_division_stats() from public, anon, authenticated;
grant execute on function public.community_division_stats() to anon, authenticated;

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
    if not m.pinned and (select count(*) from public.community_messages where division = m.division and pinned) >= 3 then
      raise exception 'A division can have at most 3 pinned messages' using errcode = '22023';
    end if;
    update public.community_messages set pinned = true, pinned_at = now() where id = p_message;
    perform public.log_admin_action('pin_message', 'community', p_message::text, 'Pinned a message in ' || m.division || ': ' || left(m.body, 60));
  else
    update public.community_messages set pinned = false, pinned_at = null where id = p_message;
    perform public.log_admin_action('unpin_message', 'community', p_message::text, 'Unpinned a message in ' || m.division || ': ' || left(m.body, 60));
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
    perform public.log_admin_action('hide_message', 'community', p_message::text, 'Hid a message in ' || m.division || ' "' || left(m.body, 50) || '": ' || v_reason);
  else
    update public.community_messages set status = 'visible' where id = p_message;
    delete from public.community_message_flags where message_id = p_message;
    perform public.log_admin_action('restore_message', 'community', p_message::text, 'Restored a message in ' || m.division || ': ' || left(m.body, 60));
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
  perform public.log_admin_action('delete_message', 'community', p_message::text, 'Deleted a message in ' || m.division || ' "' || left(m.body, 50) || '": ' || v_reason);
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
    select m.id, m.division, m.parent_id, left(m.body, 400) as body, m.status, m.pinned, m.user_id,
           public.short_name(pr.full_name) as author, m.created_at,
           (select count(*)::int from public.community_message_flags f where f.message_id = m.id) as flags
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
$$;
revoke all on function public.admin_community_queue(text, int) from public, anon, authenticated;
grant execute on function public.admin_community_queue(text, int) to authenticated;
