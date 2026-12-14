-- Changes department ids from bigint to uuid, like every other id. Existing
-- departments and the profiles and use cases linked to them are kept.
--
-- The columns are converted in place, so their indexes, grants and policies
-- stay. Only the two foreign keys are dropped and created again.

begin;

alter table public.departments
  add column new_id uuid not null default gen_random_uuid();

-- A type conversion cannot contain a subquery, but it can call a function.
create function private.new_department_id(old_id bigint)
returns uuid
language sql
stable
set search_path = ''
as $$
  select new_id from public.departments where id = old_id;
$$;

alter table public.profiles
  drop constraint profiles_department_id_fkey,
  alter column department_id type uuid using private.new_department_id(department_id);

alter table public.use_cases
  drop constraint use_cases_department_id_fkey,
  alter column department_id type uuid using private.new_department_id(department_id);

drop function private.new_department_id(bigint);

alter table public.departments alter column id drop identity;
alter table public.departments alter column id type uuid using new_id;
alter table public.departments alter column id set default gen_random_uuid();
alter table public.departments drop column new_id;

alter table public.profiles
  add constraint profiles_department_id_fkey
  foreign key (department_id) references public.departments (id);

alter table public.use_cases
  add constraint use_cases_department_id_fkey
  foreign key (department_id) references public.departments (id);

commit;
