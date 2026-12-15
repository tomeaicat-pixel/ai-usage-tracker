# AI Use-Case Tracker

A web app where employees log how they use AI at work and managers review the entries. It shows how many hours per week AI saves the company, by tool and by department.

The project is built one feature at a time from specs in `_specs/`. Parts of this file describe the target setup; if something is not in the repo yet, its feature has not been built.

## Stack

- Vite + React + TypeScript (strict mode) + React Router
- Tailwind CSS
- supabase-js, with Supabase for auth and the Postgres database
- Vitest + React Testing Library
- PGlite (development only), an in-memory Postgres for testing the migrations
- Netlify, deploying automatically from `main`

Everything must run on free tiers. Ask before adding a dependency.

## Commands

```bash
npm install        # install dependencies
npm run dev        # run the app locally
npm test           # run the tests once
npm run build      # type-check and production build, must pass before merging
npm run preview    # serve the production build locally
```

For local setup, copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Tests and the build must also pass without a `.env`.

Node 24 is set in `.nvmrc`, which Netlify also uses. `npm test` starts Vitest through `scripts/vitest.mjs`, because Vitest fails on Windows when the terminal path starts with a lowercase drive letter (`d:\`). Do not replace it with plain `vitest run`.

## Folder structure

```
_specs/                 feature specs, created with /spec from template.md
.claude/commands/       custom commands (/spec)
.claude/skills/         custom skills, one folder each with a SKILL.md
  new-dashboard-card/   how to add one number to the manager dashboard
public/_redirects       Netlify rule: /* /index.html 200
src/
  components/           shared UI components
  pages/                one component per route
  lib/                  Supabase client, auth, data access, shared constants and types
scripts/                development scripts (Vitest launcher)
supabase/migrations/    SQL for schema, triggers and RLS policies
supabase/demo/          sample data and its removal, run by hand (not migrations)
README.md               setup, sample data, demo manager and end-to-end checklist
tests/                  all tests
  helpers/database.ts   in-memory database with the real migrations applied
  helpers/supabase.ts   simulated Supabase client for testing the app
  helpers/app.tsx       renders the app at an address
```

## Roles

- **employee**: the default for every sign-up. Manages only their own use cases.
- **manager**: everything an employee can do, plus seeing all use cases, changing status and comment (also on their own use cases), and the dashboard. Set by hand in the Supabase dashboard, never chosen in the app.

## Data model

Do not rename these tables or columns. Adding columns is allowed.

- **departments**: `id`, `name`
- **profiles**: `id` (references `auth.users`), `full_name`, `department_id`, `role`, `created_at`
- **use_cases**: `id`, `user_id` (references `profiles`), `title`, `problem`, `ai_tool`, `department_id`, `hours_saved_per_week`, `status`, `manager_comment`, `screenshot_path`, `created_at`, `updated_at`
- Storage bucket **use-case-screenshots** (private): one optional image per use case, at `<author's user id>/<random name>`. `screenshot_path` must start with the author's folder (a check constraint). Its 5 MB limit and image types must match `src/lib/screenshots.ts`.

Every `id`, `user_id` and `department_id` is a `uuid`. Use them as strings in the frontend, and sort departments by `name`, because their ids have no meaningful order.

Allowed values, spelled exactly like this:

- `role`: `employee`, `manager`
- `ai_tool`: `ChatGPT`, `Claude`, `Copilot`, `Gemini`, `Other`
- `status`: `Idea` (default), `Testing`, `In use`, `Rejected`

`department_id` is optional on a profile and required on a use case. Deleting an account deletes its profile and use cases. A department in use cannot be deleted.

A database trigger creates the profile at sign-up. It takes only `full_name` from the sign-up metadata, so the sign-up form must send the name under that key.

In the frontend, keep these lists and their TypeScript types in one place under `src/lib/`. They must match the database constraints. Avoid `any`.

## Security rules

Security lives in the database. Hiding a button or redirecting a route is only for usability.

- Row Level Security is on for every table. Each migration that creates a table enables RLS on it explicitly; do not rely on Supabase project settings.
- New tables are not exposed to the API automatically. Each migration that creates a table also grants `authenticated` only the access it needs, and grants `anon` none. A "permission denied" error usually means a missing grant, not a wrong policy.
- Employees can read, create, edit and delete only their own use cases.
- Employees can never set or change `status` or `manager_comment`, on insert or update, even on their own rows. RLS works per row, not per column, so the trigger `protect_use_case` enforces it and rejects the whole request. It restricts only API requests (`anon` and `authenticated`), not the SQL editor or dashboard.
- Managers can read all use cases, but on other people's they change only `status` and `manager_comment`.
- Users cannot change their own `role`, and for now nothing else in their profile. New profiles always get `employee`, whatever the sign-up request contains.
- All logged-in users can read `departments`. Logged-out visitors cannot.
- Screenshots: users upload, read and delete files only in their own folder; managers can also read files attached to a use case; visitors can do nothing. Supabase turns on RLS for `storage.objects` itself, so the migration only adds policies. Show images through signed links (one hour), never public ones.
- Helper and trigger functions live in the `private` schema, which the API does not expose. Use `private.is_manager()` in policies instead of querying `profiles`, which would recurse.
- The frontend uses only the anon (publishable) key. The `service_role` key never goes into the code, the repository or Netlify.
- Never commit `.env`. `.env.example` has variable names only.

When a change touches the database, test in `tests/database.test.ts` that forbidden actions fail and leave the data unchanged, not only that allowed ones work.

## Behavior to keep in mind

- My use cases shows only the logged-in user's items. Filter by user in every query that loads, saves or deletes these items, because managers can reach every row. The edit page shows the same "Use case not found" message for someone else's, an unknown and an invalid id.
- Manager review loads every use case without a user filter and saves only `status` and `manager_comment`. The 500-character comment limit (`MAX_COMMENT_LENGTH`) is enforced only in the form, not in the database.
- Total hours saved and hours by department count only use cases with status `In use`.
- The dashboard loads all use cases with only the columns it needs, page by page until a page comes back empty (the project's row limit may be below the page size), and computes every number in the app. There is no database view or function for it.
- Department totals use the department on the use case, not the author's profile.
- Saving or deleting a use case uploads its new screenshot first and deletes the file that is no longer attached afterwards. A failed file deletion never fails the save; a failed save deletes the new upload.
- Every page that loads data has loading, empty and error states.
- To add a number to the manager dashboard, follow the `new-dashboard-card` skill: one card per number, with a label line that says what it counts.
- Get the Supabase client with `getSupabase()` from `src/lib/supabase.ts`, and call it only when it is needed, not at module level. It throws an error naming any missing variable, so a call at module level would break every page.

## Login and page access

- `useAuth()` from `src/components/AuthProvider.tsx` gives the current user's id and role. The role comes from `profiles`, never from the sign-up metadata.
- Every page except the not-found page goes inside an `AccessGate` in `src/App.tsx`: `guest`, `user` or `manager`. Inside `user` and `manager`, the user is always loaded.
- Never call Supabase inside the `onAuthStateChange` callback, because it can deadlock.
- Show our own error messages, based on Supabase error codes, not its message texts.
- Only sign-up checks the password length. Login checks only that the fields are filled in.
- Two settings are made by hand in the Supabase dashboard: email confirmation is off, and the minimum password length is 8, the same as `MIN_PASSWORD_LENGTH` in `src/lib/auth.ts`.

## Database changes

- Make every schema, trigger or policy change in a new file in `supabase/migrations/`. Do not edit a migration that has already been applied.
- The user runs migrations in the Supabase SQL editor. Say clearly when one needs to be run.
- Sample data in `supabase/demo/` is not a migration. It uses fixed ids, so it can run any number of times, and it touches only its own rows. It sets every text column of `auth.users` that Supabase Auth reads to `''`, never null. If the schema changes, update it, and its expected dashboard numbers in `README.md` and `tests/sample-data.test.ts`.
- The demo manager credentials in `src/lib/demo.ts` are shown on the login page and public on purpose. The account is set up by hand, as described in `README.md`.

## Workflow

1. Start from an up-to-date `main` with a clean working tree.
2. Run `/spec <feature description>`. It creates the spec and its `claude/feature/<slug>` branch.
3. Resolve the spec's open questions with the user, then plan before coding.
4. Build only what the spec covers, with tests in `tests/`.
5. Run `npm test` and `npm run build`.
6. Merge into `main` through a GitHub pull request.

Git rules:

- Never commit features directly to `main`. It must always be deployable.
- Make small commits with messages that say what changed.
- Commit the spec with its feature.

Update this file in the same pull request whenever the stack, structure, commands, tables or rules change.
