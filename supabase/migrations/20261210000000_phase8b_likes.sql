do $$
begin
  if to_regclass('public.community_votes') is not null then
    drop policy if exists "cv_insert_own" on public.community_votes;
  end if;
end $$;
drop policy if exists "cm_insert_own" on public.community_messages;
drop policy if exists "cf_insert_own" on public.community_message_flags;
drop table if exists public.community_reactions cascade;
drop table if exists public.community_upvotes cascade;
drop view if exists public.community_feed;
drop table if exists public.community_reactions cascade;
drop table if exists public.community_upvotes cascade;

create table if not exists public.community_votes (
  message_id uuid not null references public.community_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  value      smallint not null check (value in (1, -1)),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

revoke all on public.community_votes from anon, authenticated;
grant select on public.community_votes to authenticated;
grant insert (message_id, value) on public.community_votes to authenticated;
grant update (value) on public.community_votes to authenticated;
grant delete on public.community_votes to authenticated;
alter table public.community_votes enable row level security;
alter table public.community_votes force row level security;

create view public.community_feed as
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

drop policy if exists "cv_select_own" on public.community_votes;
create policy "cv_select_own" on public.community_votes for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "cv_insert_own" on public.community_votes;
create policy "cv_insert_own" on public.community_votes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
  );

drop policy if exists "cv_update_own" on public.community_votes;
create policy "cv_update_own" on public.community_votes for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id and not public.is_blocked() );

drop policy if exists "cv_delete_own" on public.community_votes;
create policy "cv_delete_own" on public.community_votes for delete to authenticated
  using ( (select auth.uid()) = user_id );

create policy "cf_insert_own" on public.community_message_flags for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not public.is_blocked()
    and exists (select 1 from public.community_feed f where f.id = message_id)
    and not exists (select 1 from public.community_messages m where m.id = message_id and m.user_id = (select auth.uid()))
  );
