begin;

create table public.rls_test_results (test text, passed boolean, detail text);
grant all on public.rls_test_results to anon, authenticated;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-a@example.test', '{"full_name":"Alice","role":"admin"}', now(), now()),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-b@example.test', '{"full_name":"Bob"}', now(), now());

do $$
declare r text;
begin
  select role into r from public.profiles where id = '00000000-0000-0000-0000-0000000000a1';
  insert into public.rls_test_results values ('T1 sign-up cannot choose admin role', r = 'user', 'role=' || coalesce(r,'null'));
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

do $$
declare n int;
begin
  select count(*) into n from public.profiles;
  insert into public.rls_test_results values ('T2 user sees only own profile', n = 1, 'rows=' || n);

  update public.profiles set full_name = 'Alice Updated' where id = '00000000-0000-0000-0000-0000000000a1';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('T3 user can edit own name', n = 1, 'rows=' || n);

  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
    insert into public.rls_test_results values ('T4 user cannot make self admin', false, 'update was allowed');
  exception when others then
    insert into public.rls_test_results values ('T4 user cannot make self admin', true, sqlerrm);
  end;

  update public.profiles set full_name = 'Hacked' where id = '00000000-0000-0000-0000-0000000000b2';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('T5 user cannot edit another user', n = 0, 'rows=' || n);

  begin
    insert into public.profiles (id, full_name, role) values (gen_random_uuid(), 'x', 'admin');
    insert into public.rls_test_results values ('T6 user cannot insert profile', false, 'insert was allowed');
  exception when others then
    insert into public.rls_test_results values ('T6 user cannot insert profile', true, sqlerrm);
  end;

  begin
    delete from public.profiles where id = '00000000-0000-0000-0000-0000000000a1';
    get diagnostics n = row_count;
    insert into public.rls_test_results values ('T7 user cannot delete profile', n = 0, 'rows=' || n);
  exception when others then
    insert into public.rls_test_results values ('T7 user cannot delete profile', true, sqlerrm);
  end;
end $$;

reset role;
set local role anon;

do $$
begin
  begin
    perform 1 from public.profiles limit 1;
    insert into public.rls_test_results values ('T8 visitor cannot read profiles', false, 'read was allowed');
  exception when others then
    insert into public.rls_test_results values ('T8 visitor cannot read profiles', true, sqlerrm);
  end;
end $$;

reset role;

select test, case when passed then 'PASS' else 'FAIL' end as result, detail
from public.rls_test_results order by test;

rollback;
