-- Sample data for demos and grading. NOT a migration: run it by hand in the
-- Supabase SQL editor, as often as you like (see README.md).
--
-- Creates 4 fictional sample employees and 13 use cases. Every sample row has
-- a fixed id, so running the script again updates the same rows instead of
-- adding new ones, and puts back any status or comment changed since. It
-- never touches other users, their use cases or the departments.
--
-- Sample employees cannot log in: they have no password and no login
-- identity. Remove everything again with remove-sample-data.sql.

begin;

do $$
declare
  missing text;
begin
  select string_agg(needed.name, ', ' order by needed.name)
  into missing
  from unnest(array['Finance', 'HR', 'IT', 'Marketing', 'Sales']) as needed (name)
  where not exists (select 1 from public.departments d where d.name = needed.name);

  if missing is not null then
    raise exception 'Missing departments: %. Nothing was changed.', missing;
  end if;
end;
$$;

create temporary table sample_users (
  id uuid primary key,
  full_name text not null,
  email text not null,
  department text not null
) on commit drop;

insert into sample_users (id, full_name, email, department) values
  ('00000000-0000-4000-8000-000000000001', 'Lina Marsh', 'lina.marsh@sample.example.com', 'Sales'),
  ('00000000-0000-4000-8000-000000000002', 'Tomas Brennik', 'tomas.brennik@sample.example.com', 'Marketing'),
  ('00000000-0000-4000-8000-000000000003', 'Priya Okonkwo', 'priya.okonkwo@sample.example.com', 'Finance'),
  ('00000000-0000-4000-8000-000000000004', 'Jonas Vell', 'jonas.vell@sample.example.com', 'IT');

-- Supabase Auth cannot read null in its text columns: the dashboard's Users
-- page and logging in then fail. So every one of them is an empty string.
-- phone stays null, because it must be unique.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token,
  reauthentication_token, raw_app_meta_data, raw_user_meta_data,
  is_sso_user, is_anonymous, created_at, updated_at
)
select
  id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  email, '', now(),
  '', '', '', '',
  '', '', '',
  '', '{"provider": "email", "providers": ["email"]}',
  jsonb_build_object('full_name', full_name),
  false, false, now(), now()
from sample_users
on conflict (id) do update set
  instance_id = excluded.instance_id,
  aud = excluded.aud,
  role = excluded.role,
  email = excluded.email,
  encrypted_password = excluded.encrypted_password,
  email_confirmed_at = coalesce(auth.users.email_confirmed_at, excluded.email_confirmed_at),
  confirmation_token = excluded.confirmation_token,
  recovery_token = excluded.recovery_token,
  email_change_token_new = excluded.email_change_token_new,
  email_change = excluded.email_change,
  email_change_token_current = excluded.email_change_token_current,
  phone_change = excluded.phone_change,
  phone_change_token = excluded.phone_change_token,
  reauthentication_token = excluded.reauthentication_token,
  raw_app_meta_data = excluded.raw_app_meta_data,
  raw_user_meta_data = excluded.raw_user_meta_data,
  is_sso_user = excluded.is_sso_user,
  is_anonymous = excluded.is_anonymous,
  updated_at = now();

-- The sign-up trigger has created the profile on the first run. This sets
-- the department and resets the name and role on every run.
insert into public.profiles (id, full_name, department_id, role)
select u.id, u.full_name, d.id, 'employee'
from sample_users u
join public.departments d on d.name = u.department
on conflict (id) do update set
  full_name = excluded.full_name,
  department_id = excluded.department_id,
  role = excluded.role;

create temporary table sample_use_cases (
  id uuid primary key,
  user_id uuid not null,
  title text not null,
  problem text not null,
  ai_tool text not null,
  department text not null,
  hours_saved_per_week numeric not null,
  status text not null,
  manager_comment text,
  days_ago integer not null
) on commit drop;

insert into sample_use_cases values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000001',
   'Follow-up emails after sales calls',
   'Writing a personal follow-up after every call took most of Friday afternoon. Now I paste my call notes and get a draft that only needs small edits.',
   'ChatGPT', 'Sales', 3, 'In use',
   'Great results. Please share your prompt with the rest of the sales team.', 40),
  ('00000000-0000-4000-9000-000000000002', '00000000-0000-4000-8000-000000000001',
   'Call notes summarised for the CRM',
   'Customer call notes were long and inconsistent, so colleagues could not find the key points. The AI turns them into a short summary with next steps.',
   'Claude', 'Sales', 2.5, 'In use', null, 35),
  ('00000000-0000-4000-9000-000000000003', '00000000-0000-4000-8000-000000000001',
   'Proposal outlines for new customers',
   'Every proposal starts from a blank page. A first outline based on the customer''s industry and needs would save a few hours per proposal.',
   'Copilot', 'Sales', 4, 'Testing', null, 12),
  ('00000000-0000-4000-9000-000000000004', '00000000-0000-4000-8000-000000000001',
   'Automatic replies to customer complaints',
   'Answering complaints takes a lot of time. The idea was to paste complaints, including order details, into the AI and send its answer directly.',
   'Gemini', 'Sales', 3, 'Rejected',
   'This would send customer data to a tool we have not approved, and replies need a human check. Not possible in this form.', 25),
  ('00000000-0000-4000-9000-000000000005', '00000000-0000-4000-8000-000000000002',
   'First drafts of social media posts',
   'We publish five posts a week and writing each one from scratch is slow. The AI drafts posts from our campaign brief in our tone of voice.',
   'ChatGPT', 'Marketing', 4, 'In use',
   'Approved. Keep a human review before anything is published.', 45),
  ('00000000-0000-4000-9000-000000000006', '00000000-0000-4000-8000-000000000002',
   'Translating campaign texts',
   'Campaigns go out in three languages and the translation agency needs a week. AI translations reviewed by a native speaker could be ready the same day.',
   'Gemini', 'Marketing', 2, 'Testing', null, 10),
  ('00000000-0000-4000-9000-000000000007', '00000000-0000-4000-8000-000000000002',
   'Generated images for blog posts',
   'Finding stock photos that fit each blog post takes time. An image generator could create a matching picture in minutes.',
   'Other', 'Marketing', 1.5, 'Rejected',
   'The licence of generated images is unclear for commercial use. Let''s revisit this next year.', 30),
  ('00000000-0000-4000-9000-000000000008', '00000000-0000-4000-8000-000000000003',
   'Sorting expense receipts',
   'Each month hundreds of receipts are sorted into cost categories by hand. The AI suggests the category and we only check the unclear ones.',
   'Copilot', 'Finance', 3.5, 'In use', null, 50),
  ('00000000-0000-4000-9000-000000000009', '00000000-0000-4000-8000-000000000003',
   'Explaining spreadsheet formulas to new colleagues',
   'New team members often ask what a complicated formula in our reports does. An AI explanation in plain language could answer most of these questions.',
   'Claude', 'Finance', 1, 'Idea', null, 5),
  ('00000000-0000-4000-9000-000000000010', '00000000-0000-4000-8000-000000000003',
   'Comments for the monthly budget report',
   'Management wants a short written explanation of the main budget differences every month. The AI drafts it from the figures and I correct the details.',
   'Claude', 'Finance', 1.25, 'In use', null, 20),
  ('00000000-0000-4000-9000-000000000011', '00000000-0000-4000-8000-000000000004',
   'Answers to common helpdesk questions',
   'Many helpdesk tickets ask the same questions about passwords, VPN and printers. The AI drafts answers from our internal guides, which we check and send.',
   'Claude', 'IT', 5, 'In use',
   'Works well. Approved for the whole IT team.', 60),
  ('00000000-0000-4000-9000-000000000012', '00000000-0000-4000-8000-000000000004',
   'Reviewing scripts before they run',
   'Small automation scripts are sometimes run without a second look. An AI review could catch obvious mistakes before they cause problems.',
   'Copilot', 'IT', 2, 'Idea', null, 3),
  ('00000000-0000-4000-9000-000000000013', '00000000-0000-4000-8000-000000000004',
   'Onboarding guides for new employees',
   'HR asked IT for clear setup guides for new employees. The AI turns our technical notes into step-by-step guides that HR can send out.',
   'ChatGPT', 'HR', 1.5, 'Testing', null, 8);

insert into public.use_cases (
  id, user_id, title, problem, ai_tool, department_id, hours_saved_per_week,
  status, manager_comment, created_at
)
select
  c.id, c.user_id, c.title, c.problem, c.ai_tool, d.id, c.hours_saved_per_week,
  c.status, c.manager_comment, now() - make_interval(days => c.days_ago)
from sample_use_cases c
join public.departments d on d.name = c.department
on conflict (id) do update set
  user_id = excluded.user_id,
  title = excluded.title,
  problem = excluded.problem,
  ai_tool = excluded.ai_tool,
  department_id = excluded.department_id,
  hours_saved_per_week = excluded.hours_saved_per_week,
  status = excluded.status,
  manager_comment = excluded.manager_comment,
  created_at = excluded.created_at;

-- Keeps the documented dashboard numbers exact. Only sample users' rows.
delete from public.use_cases
where user_id in (select id from sample_users)
  and id not in (select id from sample_use_cases);

commit;
