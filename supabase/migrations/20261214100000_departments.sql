-- Departments: a fixed list that every logged-in user can read.

begin;

create table public.departments (
  id bigint generated always as identity primary key,
  name text not null unique
);

alter table public.departments enable row level security;

revoke all on public.departments from public, anon, authenticated;
grant select on public.departments to authenticated;

create policy "Logged-in users can read departments"
  on public.departments for select
  to authenticated
  using (true);

insert into public.departments (name)
values ('Sales'), ('Marketing'), ('Finance'), ('HR'), ('IT');

commit;
