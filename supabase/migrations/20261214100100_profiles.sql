-- Profiles: one per user, created at sign-up, always with the role 'employee'.
-- To make someone a manager, change their role in the Supabase dashboard.

begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  department_id bigint references public.departments (id),
  role text not null default 'employee' check (role in ('employee', 'manager')),
  created_at timestamptz not null default now()
);

create index profiles_department_id_idx on public.profiles (department_id);

alter table public.profiles enable row level security;

-- Read only: without insert, update or delete access, nobody can change a role
-- through the API.
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;

-- Helper functions live in a schema that the API does not expose.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- "security definer" lets this read profiles without applying the policies
-- below, which call it themselves and would otherwise recurse.
create function private.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'manager'
  );
$$;

revoke all on function private.is_manager() from public;
grant execute on function private.is_manager() to authenticated;

create policy "Users read their own profile, managers read all"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select private.is_manager()));

-- Reads only full_name from the sign-up request. Anything else in it, such as
-- a role, is ignored.
create function private.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''));
  return new;
end;
$$;

revoke all on function private.create_profile_for_new_user() from public;

create trigger create_profile_after_sign_up
  after insert on auth.users
  for each row execute function private.create_profile_for_new_user();

-- Users who signed up before this migration.
insert into public.profiles (id, full_name)
select id, nullif(btrim(raw_user_meta_data ->> 'full_name'), '')
from auth.users
on conflict (id) do nothing;

commit;
