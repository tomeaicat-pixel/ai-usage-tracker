# Spec for database-schema-and-security

branch: claude/feature/database-schema-and-security

## Summary

Create the `departments`, `profiles` and `use_cases` tables, with their access rules, as SQL migrations in `supabase/migrations/`, so the whole database can be rebuilt from code. The database itself enforces who can read and change what, whatever the frontend does or a user sends directly to the API.

Out of scope: any user interface, including sign-up and login pages, and frontend data access code.

## Functional Requirements

**Migrations**
- Running the migrations in order on a new Supabase project creates everything in this spec, with no manual steps except making someone a manager.
- The user runs the migrations in the Supabase SQL editor.

**departments**

| Column | Rules |
| --- | --- |
| `id` | Primary key |
| `name` | Required, unique |

- Pre-filled with Sales, Marketing, Finance, HR and IT.

**profiles**

| Column | Rules |
| --- | --- |
| `id` | Primary key, references `auth.users` |
| `full_name` | Text, taken from the sign-up request when given |
| `department_id` | Optional, references `departments` |
| `role` | `employee` or `manager`, default `employee` |
| `created_at` | Set automatically |

- A profile is created automatically for every sign-up.
- A new profile always has the role `employee`, even if the sign-up request asks for another role.

**use_cases**

| Column | Rules |
| --- | --- |
| `id` | Primary key |
| `user_id` | Required, the author, references `profiles` |
| `title` | Required |
| `problem` | Required |
| `ai_tool` | Required: `ChatGPT`, `Claude`, `Copilot`, `Gemini` or `Other` |
| `department_id` | Required, references `departments` |
| `hours_saved_per_week` | Required, a real number of 0 or more, decimals allowed |
| `status` | `Idea`, `Testing`, `In use` or `Rejected`, default `Idea` |
| `manager_comment` | Optional |
| `created_at` | Set automatically |
| `updated_at` | Set automatically, and updated on every change |

**Access rules**
- Row Level Security is on for all three tables, enabled explicitly in the migrations.
- Logged-in users get only the table access they need. Logged-out visitors get none.

| Action | Logged out | Employee | Manager |
| --- | --- | --- | --- |
| Read departments | No | Yes | Yes |
| Change departments | No | No | No |
| Read profiles | No | Own only | All |
| Change any `role`, including own | No | No | No |
| Change own `full_name` or `department_id` in profiles | No | No | No |
| Create or delete profiles through the API | No | No | No |
| Read use cases | No | Own only | All |
| Create use cases | No | As themselves only | As themselves only |
| Edit title, problem, tool, department and hours | No | Own only | Own only |
| Delete use cases | No | Own only | Own only |
| Set or change `status` and `manager_comment` on other people's use cases | No | No | Yes |
| Set or change `status` and `manager_comment` on own use cases | No | No | Yes |

- A database trigger enforces the rules for `status` and `manager_comment`, because row rules cannot protect single columns.
- When an employee sends a forbidden `status` or `manager_comment`, the whole request fails with a clear error and nothing is saved. A value that changes nothing, such as `Idea` on creation, is accepted.
- The trigger restricts only requests made through the API. Changes made with dashboard-level access, such as in the SQL editor, can set `status` and `manager_comment` on creation and on edit, because sample data will be added that way later.
- Nobody can change a use case's author through the API.
- If a manager changes a forbidden column together with `status` or `manager_comment` on someone else's use case, nothing is saved.
- Roles are changed by hand in the Supabase dashboard. The protection rules must not block this, and a role change takes effect on the user's next request.

**Deletion and existing users**
- Deleting an account also deletes its profile and use cases.
- A department that is used by a profile or a use case cannot be deleted.
- The migrations create an `employee` profile for every existing user who has none.

**Secrets**
- The `service_role` key is never used in the frontend, the repository or Netlify. The tests must not need it either.

## Possible Edge Cases

- A sign-up request contains `role: manager`, or has no name or a blank one. Sign-up must still work and create an employee.
- A user signed up before the migrations were run, so the sign-up step never created their profile.
- An employee creates a use case with `status` set to `In use`, with a `manager_comment`, or with someone else's `user_id`.
- An employee changes `status` together with an allowed column, such as `title`.
- An employee edits their own use case after a manager has reviewed it. The existing status and comment must stay unchanged.
- A title or problem contains only spaces.
- `hours_saved_per_week` is negative, or is a special value such as "not a number" or infinity, which a simple "0 or more" check can let through.
- A client sends its own `created_at` or `updated_at`.
- A manager is changed back to employee while still logged in.
- The rule that checks whether a user is a manager reads `profiles`, which has its own access rules. This must not cause endless recursion.
- A forbidden edit or delete of a row the user cannot access may affect zero rows instead of returning an error. Tests must check that the data did not change, not only that an error appeared.
- An author's account is deleted, so their hours saved disappear from the totals.
- Sample data is added in the SQL editor, where there is no logged-in user, with a `status` other than `Idea` and a `manager_comment`.

## Acceptance Criteria

- [ ] Running the migrations in order on an empty Supabase project succeeds and creates all three tables and the five departments.
- [ ] Table names, column names and allowed values match `CLAUDE.md` exactly.
- [ ] Every sign-up creates one profile with the role `employee`, even when the request asks for `manager`.
- [ ] Row Level Security is on for all three tables, and logged-out visitors cannot read or change any of them.
- [ ] Employees can read, create, edit and delete their own use cases, and cannot see or change anyone else's.
- [ ] Employees cannot set or change `status` or `manager_comment`, on creation or on edit.
- [ ] With dashboard-level access, `status` and `manager_comment` can be set on creation and on edit.
- [ ] Managers can read all use cases and their authors' names, and on other people's can change only `status` and `manager_comment`.
- [ ] No user can change a role through the API, but changing it in the Supabase dashboard works, checked by hand.
- [ ] All logged-in users can read departments, and none can change them.
- [ ] `updated_at` changes on every edit and cannot be set by the client.
- [ ] Every rule in the access table has a test, including the attempts that must fail.
- [ ] Deleting an account deletes its profile and use cases, and a department in use cannot be deleted.
- [ ] On the hosted project, checked by hand while logged in as an employee: reading another employee's use case fails, and changing the status of one's own use case fails.
- [ ] `npm test` and `npm run build` pass without a `.env` file.
- [ ] No `service_role` key or other secret is in the repository.
- [ ] No user interface was added or changed.

## Open Questions

None open. Decisions made:

- **Managers' own use cases:** managers can set `status` and `manager_comment` on their own use cases. Otherwise a company with one manager could never approve that manager's use cases.
- **Forbidden values:** the request fails with a clear error instead of the value being silently ignored.
- **Enforcement:** a trigger protects `status` and `manager_comment`. It restricts only API requests, not dashboard-level access.
- **Testing:** PGlite, an in-memory Postgres, is approved as a development dependency and runs inside `npm test`. A short manual check on the hosted project completes it.
- **Own profile:** users cannot change their own `full_name` or `department_id` yet. A later feature can add it.
- **Department on a use case:** required, so that every use case counts in the department totals.
- **Deletion:** deleting an account deletes its profile and use cases. A department in use cannot be deleted.
- **Existing users:** the migrations create their missing profiles.

## Testing Guidelines

Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- The migrations run in order on an empty database and create the five departments.
- Sign-up creates an employee profile, including when the request asks for `manager` or has no name.
- Invalid values are rejected: missing or blank title or problem, unknown tool or status, and negative or special-value hours.
- Logged-out visitors cannot read or change any table.
- An employee can read, create, edit and delete their own use cases, but not read, edit or delete someone else's, or create one for another user.
- An employee cannot set `status` or `manager_comment` on creation or on edit, including together with an allowed change.
- An employee's edit of a reviewed use case keeps its status and comment.
- A manager can read all use cases and author names, and can change `status` and `manager_comment` on other people's, but cannot change other columns there, delete them or create them for others.
- Employees and managers cannot change any role, while a change made with dashboard-level access works and takes effect.
- With dashboard-level access, a use case can be created with a `status` and `manager_comment`, and both can be changed later.
- Logged-in users can read departments but not change them.
- Deleting an account deletes its profile and use cases, and deleting a department in use fails.
- Users who existed before the migrations get an employee profile.
- `updated_at` changes on edit, even when the client sends its own value.

For each attempt that must fail, also check that the stored data did not change. Tests must not need a `.env` file, the hosted Supabase project or the `service_role` key.

Check these by hand on the hosted project, after running the migrations. Both attempts must go through the API as a logged-in employee, not through the SQL editor, which bypasses the rules:
- Try to read another employee's use case. It must not be returned.
- Try to change the status of your own use case. It must fail, and the status must stay the same.
- Change a user's role in the Supabase dashboard. It must work.
