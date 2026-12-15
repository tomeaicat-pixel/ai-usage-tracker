-- Removes the sample data created by sample-data.sql. NOT a migration: run it
-- by hand in the Supabase SQL editor (see README.md).
--
-- Deletes only the 4 sample accounts, by their fixed ids. Their profiles and
-- use cases go with them. Other users, their data and the departments stay.

begin;

delete from auth.users
where id in (
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000004'
);

commit;
