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

**Dashboard numbers on a database with only the sample data**

These numbers hold only right after running the sample script, when the database has no other use cases:

| Card | Numbers |
|---|---|
| Hours saved per week (In use) | 19.25 |
| Use cases by status | Idea 2, Testing 3, In use 6, Rejected 2 |
| Hours by department (In use) | Sales 5.5 (2), IT 5 (1), Finance 4.75 (2), Marketing 4 (1), HR 0 (0) |
| Most used AI tools | Claude 4, ChatGPT 3, Copilot 3, Gemini 2, Other 1 |

Any other use case, such as those a grader creates, or a review that changes a sample use case's status, changes these numbers, and that is correct. The real rule is that the dashboard matches the data: its numbers match the use cases listed in Manager review (step 9 of the end-to-end check).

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

These 11 steps follow the homework's evaluation checklist one to one, in its order. Run them in a private browser window on the production site, https://ai-usage-tracker-gdp6.netlify.app/. Before merging a pull request, you can run them on its Netlify deploy preview and record the result (date, and pass or fail per step) in the pull request description.

Before you start, load the sample data and set up the demo manager as described above. The preview and the production site share the same Supabase project, so clean up afterwards.

1. **The URL opens over https and the login page loads without errors.** Open `http://ai-usage-tracker-gdp6.netlify.app/`: it redirects to https. The login page shows the login form and the demo manager account note, with no error message.
2. **A new user can sign up, log in and log out.**
   - Sign up a new test account: you land on My use cases, and the menu has no Manager review or Dashboard.
   - Log out, which opens the login page.
   - Logging in with a wrong password shows "The email or password is incorrect." Logging in with the right one works.
3. **As an employee, a new use case can be created and appears in My use cases with status Idea.** Create two use cases. Both appear in My use cases with "Status: Idea". The first is used in step 4; keep the second for steps 6 to 8.
4. **The employee can edit and delete their own use case.** Change the first use case's title and hours: the list shows the changes. Delete it: it disappears from the list.
5. **The employee does not see use cases created by other users.**
   - My use cases lists none of the sample use cases.
   - Opening `/use-cases/00000000-0000-4000-9000-000000000001/edit`, a sample use case, shows "Use case not found".
   - Opening `/review` and `/dashboard` does not show those pages.
6. **The demo manager can log in and sees all use cases, including the grader's.** Log out and log in with the demo manager credentials shown on the login page. Manager review lists all sample use cases and the test employee's kept use case.
7. **The manager can filter by status and department, change a status and add a comment.**
   - "Filter by status" `In use` lists only use cases In use (6 on sample-only data).
   - "Filter by department" `Sales` lists only Sales use cases (4 on sample-only data).
   - Both together list only use cases that match both.
   - "Clear filters" lists all again, and the count follows each change.
   - Then give the test employee's kept use case a new status and a comment, and click "Save review".
8. **Back in the employee account, the new status and comment are visible.** Log out and log back in as the test employee. In My use cases, the kept use case shows the status and the manager comment from step 7.
9. **The dashboard shows numbers that match the data.** Log in as the demo manager again and open Dashboard.
   - "Hours saved per week" equals the sum of the hours of the use cases In use in Manager review.
   - Each count under "Use cases by status" equals the number of use cases that status filter lists.
   - Before and after: note the total. In Manager review, set "Reviewing scripts before they run" (IT, Copilot, 2 hours, Idea) to `In use` and save. Open Dashboard again: the total and IT's hours are exactly 2 higher (19.25 → 21.25 on sample-only data), Idea has one fewer and In use one more.
   
   On a database with only the sample data, the numbers before step 7 are those in the table above. During grading, they include the grader's own use cases.
10. **Refreshing any page does not return a 404.** Refresh the browser on `/`, `/login`, `/signup`, `/use-cases`, an edit page, `/review`, `/dashboard` and an unknown address such as `/no-such-page`. Each page loads again, with no Netlify 404 (an unknown address shows the app's own not-found page).
11. **The footer links to the GitHub repository.** The "GitHub repository" link in the footer opens https://github.com/tomeaicat-pixel/ai-usage-tracker.

**Clean up afterwards**

1. In Authentication → Users, delete the test account from step 2. Its use cases go with it.
2. Run `supabase/demo/sample-data.sql` again. It puts "Reviewing scripts before they run" back to Idea without a comment, and undoes any other change to a sample use case.
