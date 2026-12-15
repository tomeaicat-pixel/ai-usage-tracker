# AI Use-Case Tracker

A web app where employees log how they use AI at work and managers review the entries. A manager dashboard shows how many hours per week AI saves the company, by department and by AI tool.

Built with Vite, React, TypeScript, React Router and Tailwind CSS. Supabase handles login and the Postgres database, and Netlify deploys the `main` branch. Access rules are enforced in the database with Row Level Security.

- **Employees** sign up, then create, edit and delete their own use cases.
- **Managers** also see everyone's use cases, set their status (`Idea`, `Testing`, `In use`, `Rejected`) and comment, and open the dashboard.

## Run it locally

Requires Node 24 (see `.nvmrc`).

1. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project (Project Settings → API). Use only the anon (publishable) key.
2. In the Supabase SQL editor, run the files in `supabase/migrations/` in name order.
3. In the Supabase dashboard, turn off email confirmation and set the minimum password length to 8 (Authentication → Sign In / Providers → Email).
4. Run:

```bash
npm install        # install dependencies
npm run dev        # run the app locally
npm test           # run the tests once
npm run build      # type-check and production build
npm run preview    # serve the production build locally
```

Tests and the build also work without a `.env`.

## Sample data

`supabase/demo/sample-data.sql` creates 4 fictional employees (Lina Marsh, Tomas Brennik, Priya Okonkwo and Jonas Vell) and 13 use cases across 5 departments, all four statuses and all five AI tools, some with manager comments. It is not a migration: run it only in a project used for demos or grading.

**Load or restore the sample data**

1. Open the Supabase dashboard → SQL Editor → New query.
2. Paste the whole content of `supabase/demo/sample-data.sql` and click Run.
3. Open Authentication → Users and check that the page loads and lists the 4 `@sample.example.com` accounts.

You can run the script as often as you like. Each run updates the same sample rows instead of adding new ones, and puts back any status or comment changed since. It never changes real users, their use cases or the departments. If a department is missing, the script stops with "Missing departments: …" and changes nothing.

The sample employees cannot log in. They have no password and exist only as authors of the sample use cases. You can delete one from Authentication → Users: its profile and use cases are deleted with it, and the next run of the script creates it again.

**Remove the sample data**

Run `supabase/demo/remove-sample-data.sql` in the SQL editor the same way. It deletes only the 4 sample accounts, with their profiles and use cases.

**Expected dashboard numbers**

With only the sample data in the database, the dashboard shows:

| Card | Numbers |
|---|---|
| Hours saved per week (In use) | 19.25 |
| Use cases by status | Idea 2, Testing 3, In use 6, Rejected 2 |
| Hours by department (In use) | Sales 5.5 (2), IT 5 (1), Finance 4.75 (2), Marketing 4 (1), HR 0 (0) |
| Most used AI tools | Claude 4, ChatGPT 3, Copilot 3, Gemini 2, Other 1 |

Use cases created by real users, including the demo manager, add to these numbers.

## Demo manager

The login page shows a demo manager account so a grader can test the manager role:

- Name: Demo Manager
- Email: `demo.manager@example.com`
- Password: `3PDAsL9nX*EhQJ!`

The credentials are defined in `src/lib/demo.ts`. The password is public and used for nothing else.

> **Warning:** anyone who opens the login page can log in as this manager, see every use case and change any status or comment. Only set this up in a project used for demos or grading, never in one with real or sensitive data.

**Set up the account (once per Supabase project)**

1. Open the deployed app → Sign-up. Enter the name `Demo Manager`, the email and the password above, then sign up. The account starts as an employee, like every sign-up.
2. Log out.
3. In the Supabase dashboard, open Table Editor → `profiles`, find the row with full name `Demo Manager` and change `role` from `employee` to `manager`. Save.
4. Log in to the app with the demo account. The Manager review and Dashboard links now appear in the menu.

The demo manager has no use cases of their own, so My use cases shows its empty state and the dashboard numbers above stay exact.

**If something goes wrong**

- *Supabase rejects the email at sign-up:* choose another clearly fictional address, then change it in `src/lib/demo.ts` and in this README together.
- *Manager review and Dashboard are missing after login:* the role is still `employee`. Repeat step 3, then log out and in again.
- *Someone changed the password:* in Authentication → Users, delete the demo account and repeat steps 1 to 4. Run the sample data script again if the numbers changed.

## End-to-end check

Run this check on the Netlify deploy preview of a pull request, and record the result (date, and pass or fail per step) in the pull request description. Repeat a short version on the live site after merging: steps 7, 8, 9 and 10. The preview and the live site share the same Supabase project, so clean up afterwards.

Before you start, load the sample data and set up the demo manager as described above.

1. **Sign-up:** sign up a new test account. You land logged in on My use cases, without Manager review or Dashboard.
2. **Logout and login:** log out, which opens the login page. Logging in with a wrong password shows "The email or password is incorrect." Logging in with the right one works.
3. **Create:** add a use case. It appears in My use cases.
4. **Edit:** change its title and hours. The list shows the changes.
5. **Delete:** delete it. It disappears from the list.
6. **Employee data isolation:** the test account sees none of the sample use cases. Opening `/use-cases/<id of a sample use case>/edit` shows "Use case not found". Opening `/review` and `/dashboard` does not show those pages.
7. **Manager review:** log out and log in with the demo manager credentials shown on the login page. Manager review lists all sample use cases. Change one status and comment and save.
8. **Dashboard totals:** before step 7's change, the dashboard matches the expected numbers above. After the change, opening the dashboard again shows the numbers updated accordingly.
9. **Page refresh:** refresh the browser on `/use-cases`, an edit page, `/review`, `/dashboard` and `/login`. Each page stays, with no Netlify 404.
10. **Footer link:** the GitHub repository link in the footer opens the project's repository.

**Clean up afterwards**

1. In Authentication → Users, delete the test account from step 1. Its use cases go with it.
2. Run `supabase/demo/sample-data.sql` again to undo the review change from step 7.
