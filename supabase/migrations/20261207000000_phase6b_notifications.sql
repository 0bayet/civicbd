create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  report_id  uuid references public.reports (id) on delete cascade,
  kind       text not null check (kind in ('status', 'comment', 'account')),
  title      text not null check (char_length(title) <= 140),
  body       text check (body is null or char_length(body) <= 500),
  meta       jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

alter table public.notifications enable row level security;
alter table public.notifications force row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own" on public.notifications for delete to authenticated
  using ( (select auth.uid()) = user_id );

create or replace function public.add_notification(
  p_user uuid,
  p_report uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_meta jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, report_id, kind, title, body, meta)
  values (p_user, p_report, p_kind, left(p_title, 140), left(p_body, 500), coalesce(p_meta, '{}'::jsonb));

  delete from public.notifications n
  where n.user_id = p_user
    and n.id not in (
      select k.id from public.notifications k where k.user_id = p_user order by k.created_at desc limit 100
    );
end;
$$;
revoke all on function public.add_notification(uuid, uuid, text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.notify_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_ref bigint;
begin
  if new.old_status is null then
    return new;
  end if;
  select user_id, ref_no into v_owner, v_ref from public.reports where id = new.report_id;
  if v_owner is null or v_owner is not distinct from new.changed_by then
    return new;
  end if;
  perform public.add_notification(
    v_owner,
    new.report_id,
    'status',
    'Your report CBD-' || lpad(coalesce(v_ref, 0)::text, 5, '0') || ' is now ' || replace(new.new_status, '_', ' '),
    new.note,
    jsonb_build_object('ref_no', v_ref, 'status', new.new_status)
  );
  return new;
end;
$$;
revoke all on function public.notify_status_change() from public, anon, authenticated;

drop trigger if exists history_notify_status on public.report_status_history;
create trigger history_notify_status
  after insert on public.report_status_history
  for each row execute function public.notify_status_change();

create or replace function public.notify_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_ref bigint;
begin
  select user_id, ref_no into v_owner, v_ref from public.reports where id = new.report_id;
  if v_owner is null or v_owner = new.user_id then
    return new;
  end if;
  perform public.add_notification(
    v_owner,
    new.report_id,
    'comment',
    'New comment on your report CBD-' || lpad(coalesce(v_ref, 0)::text, 5, '0'),
    null,
    jsonb_build_object('ref_no', v_ref)
  );
  return new;
end;
$$;
revoke all on function public.notify_comment() from public, anon, authenticated;

drop trigger if exists comments_notify_owner on public.report_comments;
create trigger comments_notify_owner
  after insert on public.report_comments
  for each row execute function public.notify_comment();

create or replace function public.notify_block_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_blocked is distinct from old.is_blocked then
    perform public.add_notification(
      new.id,
      null,
      'account',
      case when new.is_blocked then 'Your account was restricted' else 'Your account was restored' end,
      case when new.is_blocked then new.blocked_reason else null end,
      jsonb_build_object('blocked', new.is_blocked)
    );
  end if;
  return new;
end;
$$;
revoke all on function public.notify_block_change() from public, anon, authenticated;

drop trigger if exists profiles_notify_block on public.profiles;
create trigger profiles_notify_block
  after update of is_blocked on public.profiles
  for each row execute function public.notify_block_change();
