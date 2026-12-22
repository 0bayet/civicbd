create or replace function public.community_author_badges(p_ids uuid[])
returns table (message_id uuid, tier text)
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select r.user_id,
           row_number() over (order by count(*) desc, max(r.created_at) desc, r.user_id) as pos
    from public.reports r
    where r.status in ('verified', 'in_progress', 'resolved')
    group by r.user_id
  ),
  heroes as (
    select user_id,
           case pos when 1 then 'gold' when 2 then 'silver' when 3 then 'bronze' else 'star' end as tier
    from ranked
    where pos <= 5
  )
  select m.id, h.tier
  from public.community_messages m
  join heroes h on h.user_id = m.user_id
  join public.profiles p on p.id = m.user_id and p.role <> 'admin'
  where m.id = any (p_ids[1:200])
    and m.status = 'visible'
$$;
revoke all on function public.community_author_badges(uuid[]) from public, anon, authenticated;
grant execute on function public.community_author_badges(uuid[]) to anon, authenticated;
