create table if not exists public.report_comments (
  id            uuid primary key default gen_random_uuid(),
  report_id     uuid not null references public.reports (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body          text not null,
  status        text not null default 'visible' check (status in ('visible', 'hidden')),
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 200),
  hidden_by     uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  constraint report_comments_length check (char_length(btrim(body)) between 2 and 500),
  constraint report_comments_no_links check (body !~* '(https?://|www\.)')
);
create index if not exists report_comments_report_idx on public.report_comments (report_id, created_at);
create index if not exists report_comments_user_idx on public.report_comments (user_id, created_at desc);
create index if not exists report_comments_status_idx on public.report_comments (status, created_at desc);

revoke all on public.report_comments from anon, authenticated;
grant select on public.report_comments to authenticated;
grant insert (report_id, body) on public.report_comments to authenticated;
grant delete on public.report_comments to authenticated;

alter table public.report_comments enable row level security;
alter table public.report_comments force row level security;

drop policy if exists "comments_select_own" on public.report_comments;
create policy "comments_select_own" on public.report_comments for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "comments_select_admin" on public.report_comments;
create policy "comments_select_admin" on public.report_comments for select to authenticated
  using ( public.is_admin() );

drop policy if exists "comments_insert_own" on public.report_comments;
create policy "comments_insert_own" on public.report_comments for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'visible'
    and not public.is_blocked()
    and exists (select 1 from public.public_reports p where p.id = report_id)
  );

drop policy if exists "comments_delete_own" on public.report_comments;
create policy "comments_delete_own" on public.report_comments for delete to authenticated
  using ( (select auth.uid()) = user_id );

create or replace function public.limit_comment_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.report_comments
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Comment limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_limit_rate on public.report_comments;
create trigger comments_limit_rate
  before insert on public.report_comments
  for each row execute function public.limit_comment_rate();

create or replace function public.short_name(p_full_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when btrim(coalesce(p_full_name, '')) = '' then 'CivicBD member'
    when array_length(regexp_split_to_array(btrim(p_full_name), '\s+'), 1) = 1 then btrim(p_full_name)
    else (regexp_split_to_array(btrim(p_full_name), '\s+'))[1] || ' '
         || left((regexp_split_to_array(btrim(p_full_name), '\s+'))[array_length(regexp_split_to_array(btrim(p_full_name), '\s+'), 1)], 1) || '.'
  end;
$$;

create or replace view public.public_comments as
select
  c.id,
  c.report_id,
  c.body,
  c.created_at,
  public.short_name(p.full_name) as author_name,
  coalesce(p.role = 'admin', false) as is_team,
  coalesce(c.user_id = (select auth.uid()), false) as is_mine
from public.report_comments c
join public.reports r on r.id = c.report_id and r.status <> 'rejected'
left join public.profiles p on p.id = c.user_id
where c.status = 'visible';

revoke all on public.public_comments from public, anon, authenticated;
grant select on public.public_comments to anon, authenticated;

create table if not exists public.comment_flags (
  comment_id uuid not null references public.report_comments (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason     text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

revoke all on public.comment_flags from anon, authenticated;
grant select on public.comment_flags to authenticated;

alter table public.comment_flags enable row level security;
alter table public.comment_flags force row level security;

drop policy if exists "flags_select_admin" on public.comment_flags;
create policy "flags_select_admin" on public.comment_flags for select to authenticated
  using ( public.is_admin() );

create or replace function public.flag_comment(p_comment_id uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owner uuid;
  v_flags int;
  v_hidden boolean := false;
begin
  if v_uid is null then
    raise exception 'Sign in to report a comment' using errcode = '42501';
  end if;
  if public.is_blocked() then
    raise exception 'Your account is restricted' using errcode = '42501';
  end if;
  select user_id into v_owner from public.report_comments where id = p_comment_id and status = 'visible';
  if not found then
    raise exception 'Comment not found' using errcode = 'P0002';
  end if;
  if v_owner = v_uid then
    raise exception 'You cannot report your own comment' using errcode = '22023';
  end if;

  insert into public.comment_flags (comment_id, user_id, reason)
  values (p_comment_id, v_uid, left(nullif(btrim(coalesce(p_reason, '')), ''), 200))
  on conflict do nothing;

  select count(*) into v_flags from public.comment_flags where comment_id = p_comment_id;
  if v_flags >= 3 then
    update public.report_comments
       set status = 'hidden', hidden_reason = 'Hidden after reports from the community'
     where id = p_comment_id and status = 'visible';
    v_hidden := true;
  end if;
  return jsonb_build_object('flags', v_flags, 'hidden', v_hidden);
end;
$$;
revoke all on function public.flag_comment(uuid, text) from public, anon, authenticated;
grant execute on function public.flag_comment(uuid, text) to authenticated;

create or replace function public.admin_list_comments(
  p_filter text default 'flagged',
  p_limit int default 25,
  p_offset int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_filter text := coalesce(p_filter, 'flagged');
  v_limit int := least(greatest(coalesce(p_limit, 25), 1), 100);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_total int;
  v_rows jsonb;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if v_filter not in ('flagged', 'hidden', 'all') then
    raise exception 'Unknown filter' using errcode = '22023';
  end if;

  select count(*) into v_total
  from public.report_comments c
  where case v_filter
          when 'flagged' then c.status = 'visible' and exists (select 1 from public.comment_flags f where f.comment_id = c.id)
          when 'hidden' then c.status = 'hidden'
          else true
        end;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.created_at desc), '[]'::jsonb) into v_rows
  from (
    select c.id, c.report_id, r.ref_no, c.body, c.status, c.hidden_reason, c.created_at, c.user_id,
           coalesce(nullif(p.full_name, ''), p.email, 'Unknown user') as author_name,
           coalesce(p.is_blocked, false) as author_blocked,
           (select count(*)::int from public.comment_flags f where f.comment_id = c.id) as flag_count
    from public.report_comments c
    join public.reports r on r.id = c.report_id
    left join public.profiles p on p.id = c.user_id
    where case v_filter
            when 'flagged' then c.status = 'visible' and exists (select 1 from public.comment_flags f where f.comment_id = c.id)
            when 'hidden' then c.status = 'hidden'
            else true
          end
    order by c.created_at desc
    limit v_limit offset v_offset
  ) x;

  return jsonb_build_object(
    'total', v_total,
    'rows', v_rows,
    'summary', jsonb_build_object(
      'visible', (select count(*) from public.report_comments where status = 'visible'),
      'hidden', (select count(*) from public.report_comments where status = 'hidden'),
      'flagged', (select count(distinct f.comment_id) from public.comment_flags f
                  join public.report_comments c on c.id = f.comment_id where c.status = 'visible')
    )
  );
end;
$$;
revoke all on function public.admin_list_comments(text, int, int) from public, anon, authenticated;
grant execute on function public.admin_list_comments(text, int, int) to authenticated;

create or replace function public.admin_moderate_comment(p_comment_id uuid, p_action text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reason text := left(nullif(btrim(coalesce(p_reason, '')), ''), 200);
  c public.report_comments;
  v_ref bigint;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('hide', 'restore', 'delete') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  select * into c from public.report_comments where id = p_comment_id for update;
  if not found then
    raise exception 'Comment not found' using errcode = 'P0002';
  end if;
  select ref_no into v_ref from public.reports where id = c.report_id;

  if p_action = 'hide' then
    if c.status = 'hidden' then
      raise exception 'The comment is already hidden' using errcode = '22023';
    end if;
    update public.report_comments
       set status = 'hidden', hidden_reason = coalesce(v_reason, 'Hidden by a moderator'), hidden_by = v_uid
     where id = p_comment_id;
  elsif p_action = 'restore' then
    if c.status = 'visible' then
      raise exception 'The comment is already visible' using errcode = '22023';
    end if;
    update public.report_comments set status = 'visible', hidden_reason = null, hidden_by = null where id = p_comment_id;
    delete from public.comment_flags where comment_id = p_comment_id;
  else
    delete from public.report_comments where id = p_comment_id;
  end if;

  perform public.log_admin_action(
    case p_action when 'hide' then 'hide_comment' when 'restore' then 'restore_comment' else 'delete_comment' end,
    'comment',
    p_comment_id::text,
    initcap(p_action) || ' comment on CBD-' || lpad(coalesce(v_ref, 0)::text, 5, '0') || ': "' || left(c.body, 80) || '"'
      || coalesce(' (' || v_reason || ')', '')
  );
end;
$$;
revoke all on function public.admin_moderate_comment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_moderate_comment(uuid, text, text) to authenticated;
