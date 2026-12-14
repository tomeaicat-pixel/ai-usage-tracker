-- Use cases: employees manage their own, managers review everyone's.

begin;

create table public.use_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (title ~ '\S'),
  problem text not null check (problem ~ '\S'),
  ai_tool text not null
    check (ai_tool in ('ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other')),
  department_id bigint not null references public.departments (id),
  -- The upper limit rejects 'Infinity' and 'NaN', which Postgres sorts above
  -- every other number.
  hours_saved_per_week numeric not null
    check (hours_saved_per_week >= 0 and hours_saved_per_week < 'Infinity'),
  status text not null default 'Idea'
    check (status in ('Idea', 'Testing', 'In use', 'Rejected')),
  manager_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index use_cases_user_id_idx on public.use_cases (user_id);
create index use_cases_department_id_idx on public.use_cases (department_id);

alter table public.use_cases enable row level security;

revoke all on public.use_cases from public, anon, authenticated;
grant select, insert, update, delete on public.use_cases to authenticated;

-- Policies decide which rows a user can reach. The trigger below decides which
-- columns they can change.
create policy "Users read their own use cases, managers read all"
  on public.use_cases for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_manager()));

create policy "Users create use cases as themselves"
  on public.use_cases for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users edit their own use cases, managers review all"
  on public.use_cases for update
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_manager()))
  with check (user_id = (select auth.uid()) or (select private.is_manager()));

create policy "Users delete their own use cases"
  on public.use_cases for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Must stay "security invoker" (the default): it recognises API requests by
-- current_user, which "security definer" would replace with the owner.
create function private.protect_use_case()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  -- The SQL editor and the dashboard do not run as these roles, so they are
  -- not restricted.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();

    if (new.status is distinct from 'Idea' or new.manager_comment is not null)
      and not private.is_manager()
    then
      raise exception 'Only managers can set status or manager_comment'
        using errcode = 'insufficient_privilege';
    end if;

    return new;
  end if;

  new.created_at := old.created_at;

  if new.id is distinct from old.id or new.user_id is distinct from old.user_id then
    raise exception 'The id and author of a use case cannot be changed'
      using errcode = 'insufficient_privilege';
  end if;

  if (new.status is distinct from old.status
      or new.manager_comment is distinct from old.manager_comment)
    and not private.is_manager()
  then
    raise exception 'Only managers can change status or manager_comment'
      using errcode = 'insufficient_privilege';
  end if;

  -- Compares whole rows, so columns added later are protected too.
  if old.user_id is distinct from auth.uid()
    and (to_jsonb(new) - array['status', 'manager_comment', 'updated_at'])
      is distinct from
        (to_jsonb(old) - array['status', 'manager_comment', 'updated_at'])
  then
    raise exception 'Managers can change only status and manager_comment on other people''s use cases'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

revoke all on function private.protect_use_case() from public;

create trigger protect_use_case
  before insert or update on public.use_cases
  for each row execute function private.protect_use_case();

commit;
