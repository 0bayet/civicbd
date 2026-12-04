update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'REPLACE_WITH_ADMIN_EMAIL');

