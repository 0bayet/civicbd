begin;

create table public.p9_results (n serial, test text, passed boolean, detail text);
create table public.p9_ids (k text primary key, id uuid);
grant all on public.p9_results, public.p9_ids to anon, authenticated;
grant usage on sequence public.p9_results_n_seq to anon, authenticated;

create function public.t(p_test text, p_ok boolean, p_detail text default '') returns void language sql as
  $$ insert into public.p9_results (test, passed, detail) values (p_test, coalesce(p_ok, false), p_detail) $$;
create function public.t_as(p_uid text) returns void language sql as
  $$ select set_config('request.jwt.claims', case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true) $$;
create function public.t_err(q text) returns text language plpgsql as
  $$ begin execute q; return null; exception when others then return sqlerrm; end $$;
create function public.t_id(p_k text) returns uuid language sql stable as $$ select id from public.p9_ids where k = p_k $$;
create function public.t_say(p_k text, p_division text, p_body text, p_parent text default null, p_category text default null) returns text language plpgsql as
  $$
  declare v_id uuid;
  begin
    insert into public.community_messages (division, category, body, parent_id)
    values (p_division, p_category, p_body, case when p_parent is null then null else public.t_id(p_parent) end)
    returning id into v_id;
    insert into public.p9_ids (k, id) values (p_k, v_id) on conflict (k) do update set id = excluded.id;
    return null;
  exception when others then
    return sqlerrm;
  end
  $$;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p8-a@example.test','{"full_name":"Alice Rahman"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p8-b@example.test','{"full_name":"Bob Sarker"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p8-c@example.test','{"full_name":"Cara Das"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000d4','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p8-d@example.test','{"full_name":"Dev Roy"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p8-admin@example.test','{"full_name":"Admin One"}',now(),now()),
 ('00000000-0000-0000-0000-0000000000f6','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p8-bad@example.test','{"full_name":"Fahim Blocked"}',now(),now());
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000e5';
update public.profiles set is_blocked = true, blocked_reason = 'test block' where id = '00000000-0000-0000-0000-0000000000f6';

set local role anon;
select public.t_as(null);
do $$
declare e text; n int;
begin
  e := public.t_err('insert into public.community_messages (division, body) values (''dhaka'', ''hello'')');
  perform public.t('V1 a visitor cannot post', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select * from public.community_messages');
  perform public.t('V2 a visitor cannot read the raw messages table', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select * from public.community_votes');
  perform public.t('V3 a visitor cannot read raw votes', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select user_id from public.community_feed');
  perform public.t('V4 the public feed has no user_id column', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select * from public.community_division_stats()');
  perform public.t('V5 division rooms are gone, there is no stats function', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_pin_message(gen_random_uuid(), true)');
  perform public.t('V6 a visitor cannot call an admin function', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000a1');
do $$
declare e text; n int; i int;
begin
  e := public.t_say('a1', 'dhaka', 'Road work on Mirpur Road is finished 💚🔥');
  perform public.t('M1 a signed-in user can post in a division (with emoji)', e is null, coalesce(e, 'ok'));
  e := public.t_err('insert into public.community_messages (division, body) values (''atlantis'', ''hello there'')');
  perform public.t('M2 an unknown division is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_say('x', 'dhaka', '    ');
  perform public.t('M3 an empty message is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_say('x', 'dhaka', repeat('a', 1001));
  perform public.t('M4 a 1001 character message is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_say('x', 'dhaka', 'Visit www.example.com now');
  perform public.t('M5 a message with a link is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_messages (division, body, pinned) values (''dhaka'', ''I pin myself'', true)');
  perform public.t('M6 a user cannot pin their own message', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_messages (division, body, status) values (''dhaka'', ''Hidden on arrival'', ''hidden'')');
  perform public.t('M7 a user cannot choose the status', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_messages (division, body, user_id) values (''dhaka'', ''Posting as Bob'', ''00000000-0000-0000-0000-0000000000b2'')');
  perform public.t('M8 a user cannot post as someone else', e is not null, coalesce(e, 'allowed'));
  e := public.t_say('x', 'dhaka', 'Road work on Mirpur Road is finished 💚🔥');
  perform public.t('M9 the same message twice in an hour is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_say('a1r', null, 'Thanks for the update everyone', 'a1');
  perform public.t('M10 a user can reply to a main message', e is null, coalesce(e, 'ok'));
  e := public.t_say('x', null, 'A reply to a reply', 'a1r');
  perform public.t('M11 replies to replies are refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_say('x', 'sylhet', 'Reply that carries a tag', 'a1');
  perform public.t('M12 a reply cannot carry a division tag', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('update public.community_messages set division = ''sylhet'' where user_id = auth.uid()');
  perform public.t('M13 tags cannot be changed through the API', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('update public.community_messages set pinned = true where user_id = auth.uid()');
  perform public.t('M14 pinned cannot be changed through the API', e is not null, coalesce(e, 'allowed'));
  select count(*) into n from public.community_feed where division = 'dhaka';
  perform public.t('M15 the Dhaka tag matches the main message only', n = 1, 'rows=' || n);
  select count(*) into n from public.community_feed where author_name = 'Alice R.' and is_mine;
  perform public.t('M16 the author shows as "Alice R." and is_mine is true', n = 2, 'rows=' || n);
  for i in 1..18 loop
    perform public.t_say('bulk' || i, 'khulna', 'Bulk message number ' || i);
  end loop;
  e := public.t_say('x', 'khulna', 'One message too many in an hour');
  perform public.t('M17 the 21st message in an hour is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_votes (message_id, value) values (public.t_id(''a1''), 1)');
  perform public.t('L1 you can like your own message', e is null, coalesce(e, 'ok'));
  e := public.t_err('insert into public.community_message_flags (message_id) values (public.t_id(''a1''))');
  perform public.t('F1 you cannot flag your own message', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000b2');
do $$
declare e text; n int; k int;
begin
  e := public.t_err('insert into public.community_votes (message_id, value) values (public.t_id(''a1''), 1)');
  perform public.t('L2 a resident can like a message', e is null, coalesce(e, 'ok'));
  e := public.t_err('insert into public.community_votes (message_id, value) values (public.t_id(''a1''), 1)');
  perform public.t('L3 voting twice on one message is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_votes (message_id, user_id, value) values (public.t_id(''a1r''), ''00000000-0000-0000-0000-0000000000c3'', 1)');
  perform public.t('L4 you cannot vote as someone else', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_votes (message_id, value) values (public.t_id(''a1r''), 5)');
  perform public.t('L5 a value other than like or dislike is refused', e is not null, coalesce(e, 'allowed'));
  select likes into n from public.community_feed where id = public.t_id('a1');
  perform public.t('L6 the like count shows 2 (author and resident)', n = 2, 'likes=' || n);
  select count(*) into n from public.community_feed where id = public.t_id('a1') and my_vote = 1;
  perform public.t('L7 my_vote is 1 for the voter', n = 1, 'rows=' || n);
  e := public.t_err('update public.community_votes set value = -1 where message_id = public.t_id(''a1'') and user_id = auth.uid()');
  select likes, dislikes into n, k from public.community_feed where id = public.t_id('a1');
  perform public.t('L8 switching to dislike moves the count (1 like, 1 dislike)', n = 1 and k = 1, 'likes=' || n || ' dislikes=' || k);
  select count(*) into n from public.community_votes;
  perform public.t('L9 a user reads only their own vote rows', n = 1, 'rows=' || n);
  e := public.t_err('update public.community_votes set user_id = ''00000000-0000-0000-0000-0000000000c3'' where message_id = public.t_id(''a1'')');
  perform public.t('L10 a vote cannot be handed to someone else', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_votes (message_id, value) values (public.t_id(''a1r''), -1)');
  perform public.t('L11 replies can be disliked too', e is null, coalesce(e, 'ok'));
  e := public.t_err('delete from public.community_votes where message_id = public.t_id(''a1r'') and user_id = auth.uid()');
  select dislikes into n from public.community_feed where id = public.t_id('a1r');
  perform public.t('L12 a vote can be removed', n = 0, 'dislikes=' || n);

  e := public.t_say('b1', 'sylhet', 'Tea gardens are beautiful this week');
  perform public.t('M18 a second user can post in another division', e is null, coalesce(e, 'ok'));
  e := public.t_say('b2', 'sylhet', 'Pothole near the station', null, 'roads');
  perform public.t('T2 a message can carry a division tag and a category tag', e is null, coalesce(e, 'ok'));
  e := public.t_say('b3', null, 'Garbage is piling up on our street', null, 'roads');
  perform public.t('T3 a message can carry a category tag only', e is null, coalesce(e, 'ok'));
  e := public.t_say('b4', null, 'A message with no tag at all');
  perform public.t('T4 a message can have no tag', e is null, coalesce(e, 'ok'));
  e := public.t_say('x', null, 'Bad category here', null, 'aliens');
  perform public.t('T5 an unknown category is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_say('x', null, 'Reply with a category', 'a1', 'roads');
  perform public.t('T6 a reply cannot carry a category tag', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_upvotes (message_id) values (public.t_id(''a1''))');
  perform public.t('UP1 a resident can upvote a message', e is null, coalesce(e, 'ok'));
  e := public.t_err('insert into public.community_upvotes (message_id) values (public.t_id(''a1''))');
  perform public.t('UP2 upvoting twice is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_upvotes (message_id) values (public.t_id(''b2''))');
  perform public.t('UP3 you cannot upvote your own message', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_upvotes (message_id, user_id) values (public.t_id(''a1r''), ''00000000-0000-0000-0000-0000000000c3'')');
  perform public.t('UP4 you cannot upvote as someone else', e is not null, coalesce(e, 'allowed'));
  select count(*) into n from public.community_feed where id = public.t_id('a1') and upvotes = 1 and i_upvoted;
  perform public.t('UP5 the feed shows 1 upvote and i_upvoted', n = 1, 'rows=' || n);
  select count(*) into n from public.community_feed where id = public.t_id('a1') and upvotes = 1 and likes >= 1 and dislikes >= 1;
  perform public.t('UP6 like and upvote are separate counters', n = 1, 'rows=' || n);
  e := public.t_err('delete from public.community_upvotes where message_id = public.t_id(''a1'') and user_id = auth.uid()');
  select count(*) into n from public.community_feed where id = public.t_id('a1') and upvotes = 0 and not i_upvoted;
  perform public.t('UP7 an upvote can be removed', e is null and n = 1, coalesce(e, 'rows=' || n));
  e := public.t_err('insert into public.community_upvotes (message_id) values (public.t_id(''a1''))');
  e := public.t_err('delete from public.community_messages where id = public.t_id(''a1'')');
  select count(*) into n from public.community_feed where id = public.t_id('a1');
  perform public.t('D1 a user cannot delete someone else''s message', n = 1, 'still there=' || n);
  e := public.t_err('insert into public.community_message_flags (message_id) values (public.t_id(''a1''))');
  perform public.t('F2 a resident can flag a message', e is null, coalesce(e, 'ok'));
  e := public.t_err('insert into public.community_message_flags (message_id) values (public.t_id(''a1''))');
  perform public.t('F3 flagging twice is refused', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_pin_message(public.t_id(''a1''), true)');
  perform public.t('P1 a normal user cannot pin', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_community_queue()');
  perform public.t('P2 a normal user cannot open the moderation queue', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000c3');
do $$
declare e text; n int;
begin
  select count(*) into n from public.community_feed where id = public.t_id('a1') and my_vote = 0;
  perform public.t('L13 another user does not see someone else as their own vote', n = 1, 'rows=' || n);
  e := public.t_err('insert into public.community_message_flags (message_id) values (public.t_id(''a1''))');
  perform public.t('F4 second flag', e is null, coalesce(e, 'ok'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000d4');
do $$
declare e text; n int;
begin
  e := public.t_err('insert into public.community_message_flags (message_id) values (public.t_id(''a1''))');
  select count(*) into n from public.community_feed where id = public.t_id('a1');
  perform public.t('F5 three different flags hide a message automatically', e is null and n = 0, coalesce(e, 'visible rows=' || n));
  select count(*) into n from public.community_feed where id = public.t_id('a1r');
  perform public.t('F6 replies of a hidden message are hidden too', n = 0, 'rows=' || n);
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000f6');
do $$
declare e text;
begin
  e := public.t_say('x', 'dhaka', 'A blocked user posting');
  perform public.t('B1 a blocked user cannot post', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_votes (message_id, value) values (public.t_id(''b1''), 1)');
  perform public.t('B2 a blocked user cannot like', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_votes (message_id, value) values (public.t_id(''b1''), -1)');
  perform public.t('B3 a blocked user cannot dislike', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_message_flags (message_id) values (public.t_id(''b1''))');
  perform public.t('B4 a blocked user cannot flag', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('insert into public.community_upvotes (message_id) values (public.t_id(''b1''))');
  perform public.t('B5 a blocked user cannot upvote', e is not null, coalesce(e, 'allowed'));
end $$;

reset role;
set local role authenticated;
select public.t_as('00000000-0000-0000-0000-0000000000e5');
do $$
declare e text; n int; j jsonb; ok boolean;
begin
  e := public.t_say('adm1', 'dhaka', 'Welcome to the Dhaka community. Please be kind.');
  perform public.t('A1 an administrator can post a normal message', e is null, coalesce(e, 'ok'));
  select count(*) into n from public.community_feed where id = public.t_id('adm1') and is_official;
  perform public.t('A2 the admin message is marked official', n = 1, 'rows=' || n);

  e := public.t_err('select public.admin_pin_message(public.t_id(''adm1''), true)');
  perform public.t('A3 the admin can pin a main message', e is null, coalesce(e, 'ok'));
  select count(*) into n from public.community_feed where id = public.t_id('adm1') and pinned;
  perform public.t('A4 the pinned flag shows in the feed', n = 1, 'rows=' || n);
  e := public.t_err('select public.admin_pin_message(public.t_id(''a1r''), true)');
  perform public.t('A5 a reply cannot be pinned', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_pin_message(public.t_id(''a1''), true)');
  perform public.t('A6 a hidden message cannot be pinned', e is not null, coalesce(e, 'allowed'));
  perform public.t_say('adm2', 'dhaka', 'Second pinned notice');
  perform public.t_say('adm3', 'dhaka', 'Third pinned notice');
  perform public.t_say('adm4', 'sylhet', 'Fourth notice that is too many');
  perform public.admin_pin_message(public.t_id('adm2'), true);
  perform public.admin_pin_message(public.t_id('adm3'), true);
  e := public.t_err('select public.admin_pin_message(public.t_id(''adm4''), true)');
  perform public.t('A7 at most 3 pinned messages in total, whatever the division tag', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_pin_message(public.t_id(''adm3''), false)');
  select count(*) into n from public.community_feed where id = public.t_id('adm3') and not pinned;
  perform public.t('A8 the admin can unpin', e is null and n = 1, coalesce(e, 'rows=' || n));
  e := public.t_err('select public.admin_pin_message(public.t_id(''adm4''), true)');
  perform public.t('A9 a slot frees up after unpinning', e is null, coalesce(e, 'ok'));

  j := public.admin_community_queue('flagged');
  perform public.t('A10 the queue lists the flagged message with 3 flags', jsonb_array_length(j) = 1 and (j->0->>'flags')::int = 3, left(j::text, 100));
  j := public.admin_community_queue('hidden');
  perform public.t('A11 the queue lists hidden messages', jsonb_array_length(j) = 1, left(j::text, 80));
  j := public.admin_community_queue('pinned');
  perform public.t('A12 the queue lists pinned messages', jsonb_array_length(j) = 3, left(j::text, 80));
  j := public.admin_community_queue('recent');
  perform public.t('A12b the queue rows carry the category and upvote count', (j->0) ? 'category' and (j->0) ? 'upvotes', left((j->0)::text, 100));
  e := public.t_err('select public.admin_community_queue(''bogus'')');
  perform public.t('A13 an unknown queue filter is refused', e is not null, coalesce(e, 'allowed'));

  e := public.t_err('select public.admin_set_message_hidden(public.t_id(''b1''), true, null)');
  perform public.t('A14 hiding needs a reason', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_set_message_hidden(public.t_id(''adm4''), true, ''Off topic notice'')');
  select count(*) into n from public.community_feed where id = public.t_id('adm4');
  perform public.t('A15 hiding a pinned message hides it and removes the pin', e is null and n = 0, coalesce(e, 'rows=' || n));
  e := public.t_err('select public.admin_set_message_hidden(public.t_id(''a1''), false)');
  select count(*) into n from public.community_feed where id = public.t_id('a1');
  perform public.t('A16 restoring shows the message again', e is null and n = 1, coalesce(e, 'rows=' || n));
  select count(*) into n from public.community_message_flags where message_id = public.t_id('a1');
  perform public.t('A17 restoring clears the flags', n = 0, 'flags=' || n);

  e := public.t_err('select public.admin_delete_message(public.t_id(''b1''), ''no'')');
  perform public.t('A18 deleting needs a real reason', e is not null, coalesce(e, 'allowed'));
  e := public.t_err('select public.admin_delete_message(public.t_id(''a1''), ''Spam in this division'')');
  select count(*) into n from public.community_messages where id in (public.t_id('a1'), public.t_id('a1r'));
  perform public.t('A19 deleting a message also deletes its replies', e is null and n = 0, coalesce(e, 'rows=' || n));
  e := public.t_err('select public.admin_delete_message(public.t_id(''a1''), ''Deleting it twice now'')');
  perform public.t('A20 deleting a missing message is refused', e is not null, coalesce(e, 'allowed'));

  select count(*) into n from public.admin_audit_log where action in ('pin_message', 'unpin_message', 'hide_message', 'restore_message', 'delete_message');
  perform public.t('A21 every pin, hide, restore and delete is in the audit log', n >= 8, 'rows=' || n);
end $$;

reset role;
set local role anon;
select public.t_as(null);
do $$
declare n int; m int;
begin
  select count(*) into n from public.community_feed where division = 'dhaka';
  perform public.t('V7 the Dhaka tag matches the 3 admin notices that are still visible', n = 3, 'rows=' || n);
  select count(*) into n from public.community_feed where division = 'sylhet';
  perform public.t('V8 the Sylhet tag shows its two messages', n = 2, 'rows=' || n);
  select count(*) into n from public.community_feed where division = 'khulna';
  perform public.t('V9 the public can filter by a division tag', n = 18, 'rows=' || n);
  select count(*) into n from public.community_feed where parent_id is null;
  perform public.t('V10 one shared feed: everyone sees every division together', n >= 22, 'rows=' || n);
  select count(*) into n from public.community_feed where category = 'roads';
  perform public.t('T1 the public can filter by a report category tag', n = 2, 'rows=' || n);
end $$;

reset role;
select n, case when passed then 'PASS' else 'FAIL' end as result, test, detail from public.p9_results order by n;
rollback;
