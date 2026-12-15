# Spec for demo-data-and-manager-access

branch: claude/feature/demo-data-and-manager-access

## Summary

Prepare the app for grading. A grader should be able to open the deployed app, log in as a manager straight away, and find enough realistic data on the review page and the dashboard to judge them.

This feature adds three things:

1. **Repeatable sample data**: a SQL script, run by hand in the Supabase SQL editor, that creates several fictional sample employees and at least 10 realistic use cases spread over at least 3 departments, all four statuses and several AI tools, some with manager comments. Running it again creates no duplicates and never touches real users or their data.
2. **Demo manager account**: a dedicated account with a fictional name, created through the app's normal sign-up and promoted to `manager` by hand in the Supabase dashboard. The login page shows its email and password so a grader can test the manager role.
3. **Documentation and an end-to-end check**: a new `README.md` with a short project description, local setup, the steps for loading the sample data and setting up the demo manager, and a checklist for a manual check of the app's main flows. The check runs on the pull request's Netlify deploy preview, and its result is recorded in the pull request description.

The sample data is not a migration: it is not part of the schema, and it is run on purpose, not as part of setting up the database. No table, column, policy or trigger changes.

Out of scope: new product features, an in-app way to load or reset demo data, a demo employee account shown on the login page, automated browser (end-to-end) tests, and changes to the existing roles or security rules.

## Functional Requirements

**Sample data script**
- One SQL script, kept in the repository outside `supabase/migrations/`, run by hand in the Supabase SQL editor.
- It creates several (at least 3) fictional sample employees, each with a full name, a department and the role `employee`. Names are clearly fictional and not those of real people.
- It creates at least 10 use cases written as realistic workplace examples: a meaningful title, a problem description of one or two sentences and a plausible number of hours saved per week.
- Together the use cases cover:
  - at least 3 departments, using the existing departments, found by name;
  - all four statuses: `Idea`, `Testing`, `In use`, `Rejected`;
  - at least 3 different AI tools from the allowed list;
  - several use cases with a manager comment, at least one of them `Rejected` with a reason, and several without.
- Several use cases are `In use` in more than one department, so the total hours card and the department table show meaningful, non-zero numbers that differ between departments.
- Values use exactly the allowed spellings for `ai_tool` and `status`.
- Each use case's department is set on the use case. Some may differ from the author's profile department, matching how the app already works.
- Hours have at most two decimals, and the expected dashboard totals are written down in the documentation so a grader can check them.

**Repeatability and safety**
- The sample employees and sample use cases have fixed, recognisable identities, so the script can tell its own rows apart from real users' rows.
- Running the script twice, or more often, leaves exactly one copy of each sample employee and each sample use case. It never creates duplicates.
- Running it again restores the sample rows to their original content, including status and manager comment, so the dashboard numbers in the documentation are correct after a re-run.
- The script never creates, changes or deletes real users, their profiles or their use cases, and never changes departments. Use cases a real user or manager created or reviewed stay exactly as they were.
- The script runs as a single transaction: if anything fails, nothing is changed.
- If a department the script needs does not exist, the script stops with a clear message and changes nothing.
- The script creates the sample employees' accounts directly in Supabase Auth, without a password, so their profiles can exist. Sample employees cannot log in: they exist only so their use cases have an author.
- Every text column of the Auth user table that Supabase Auth reads, such as the confirmation, recovery, token and email change columns, is set to an empty string, never left empty. Empty values there are known to break the Users page in the Supabase dashboard and logging in.
- The sample accounts are safe to delete from the Supabase dashboard's Users page: deleting one also deletes its profile and use cases, and leaves nothing behind that blocks the deletion.
- The documentation explains how to remove the sample data again, touching only the sample rows.

**Demo manager account**
- A dedicated account with the full name "Demo Manager" and the email `demo.manager@example.com`, on a reserved domain that cannot belong to a real person. If Supabase rejects this address at sign-up, the user chooses another clearly fictional address, and the login page and `README.md` are updated together.
- Its password is `3PDAsL9nX*EhQJ!`. It is used for nothing else and is not the password of any real account. Because it is shown publicly, it is treated as public, not as a secret.
- The demo manager has no use cases of their own, so the documented dashboard numbers are exact. My use cases shows its normal empty state for them.
- The account is created through the app's normal sign-up page, which creates its profile with the role `employee` like every other sign-up.
- The role is then changed to `manager` by hand in the Supabase dashboard (Table Editor, `profiles`). The app never offers a way to become a manager.
- The account does not depend on the sample data script, and the script does not create, change or delete it.

**Login page**
- The login page shows a short, clearly labelled note with the demo manager's email and password, saying it is a demo account for testing the manager role.
- The note is always shown, on every deploy and locally. There is no setting to hide it.
- The note is plain text that can be selected and copied. It does not fill in or submit the form by itself.
- The note does not change how logging in works, its validation or its error messages.
- The note is readable on phone and desktop widths and by a screen reader, and matches the existing design.
- The email and password shown are defined in one place in the app, so they can be changed without searching the code.

**Documentation**
- A new `README.md` at the repository root, the only place for this documentation. It contains:
  - a short description of the project;
  - how to run it locally, matching the commands and `.env` setup in `CLAUDE.md`;
  - the demo data and demo manager steps below;
  - the end-to-end checklist. Results of a check are not recorded in `README.md`.
- Short, numbered steps for:
  - loading the sample data in the Supabase SQL editor, and running it again;
  - checking by hand, after running the script, that the Supabase dashboard's Users page still loads and lists the sample accounts;
  - removing the sample data;
  - creating the demo manager through sign-up and setting its role to `manager` in the Supabase dashboard, then checking that the Manager review and Dashboard links appear after logging in again;
  - what to do if the demo manager's role is changed back or its password is changed.
- The expected dashboard numbers for the sample data alone: total hours, counts per status, hours per department and the tool ranking. A note says that real use cases add to these numbers.
- A warning that anyone who reads the login page can log in as the demo manager and change the status and comment of any use case, so the demo setup belongs in a grading or demo project, not one with sensitive data.
- `CLAUDE.md` is updated with where the script and the documentation live.

**End-to-end check**
- The checklist lives in `README.md`. The check runs on the Netlify deploy preview of the pull request, and its result, with the date and a pass or fail for each step, is recorded in the pull request description. Any failure found is reported to the user, not fixed silently.
- After merging, a short repeat on the live site confirms login as the demo manager, the dashboard numbers, page refresh and the footer link.
- The check covers:
  - **Sign-up**: a new account can sign up and lands logged in as an employee.
  - **Login and logout**: logging out returns to the login page; logging in again works; a wrong password shows our own error message.
  - **Create, edit, delete**: the new employee creates a use case, edits it and deletes it, and My use cases reflects each change.
  - **Employee data isolation**: the employee sees only their own use cases, does not see sample use cases, cannot open another person's use case by its address ("Use case not found"), and does not see or reach Manager review or Dashboard.
  - **Manager review**: the demo manager logs in with the credentials on the login page, sees all use cases including the sample ones, and changes a status and comment.
  - **Dashboard totals**: the dashboard matches the documented numbers, and after the review change above the numbers change as expected when the page is opened again.
  - **Page refresh**: refreshing on every route (`/use-cases`, an edit page, `/review`, `/dashboard`, `/login`) keeps the page, with no Netlify 404.
  - **Footer link**: the footer's GitHub repository link opens the project's repository.
- The deploy preview uses the same Supabase project as the live site. After the check, any test data it created, including the test sign-up account, is removed and the sample data is restored by running the script again, so the documented numbers are correct for the grader.

## Possible Edge Cases

- The script is run a second time after a manager changed the status or comment of a sample use case: the sample rows go back to their original values, and nothing is duplicated.
- The script is run after an employee or manager created real use cases: those are left untouched and still count on the dashboard.
- A real user happens to have the same full name as a sample employee: the script still identifies its rows by their fixed identities, never by name.
- A real user signs up with an email that the sample employees use: the sample emails are on a fictional domain that cannot receive mail, so this is not possible in practice; the script must still not overwrite a real user if it happens.
- A department used by the sample data was renamed or deleted: the script stops with a clear message and changes nothing.
- Sample data is removed while a department is still used by it: removing it frees the department again.
- Someone tries to log in as a sample employee: it fails with the normal login error.
- The demo manager signs up but the role is not yet changed: logging in works as an employee, without Manager review or Dashboard. The documentation explains this.
- Supabase rejects `demo.manager@example.com` at sign-up: the user chooses another clearly fictional address, and the login page and `README.md` are updated together.
- A sample account is deleted from the Supabase dashboard's Users page: its profile and use cases go with it, and running the script again recreates it.
- The Users page of the Supabase dashboard fails to load after the script runs: this is a failure of the script, found by the hand check in `README.md`.
- The deploy preview does not get the Supabase environment variables: the check cannot run there, and this is reported to the user.
- A grader changes the demo manager's password or deletes its use cases: the documentation explains how to restore the account and the sample data.
- The demo manager has no use cases of their own, so the dashboard numbers in `README.md` are exact as long as no real use cases exist. If a grader creates use cases as the demo manager, the numbers change.
- The page is used without a `.env`: the login page still renders its demo note, and tests and build pass.

## Acceptance Criteria

- Running the sample data script in an empty project (with the migrations applied) creates at least 3 sample employees and at least 10 use cases covering at least 3 departments, all four statuses, at least 3 AI tools and several manager comments.
- Running it twice gives the same rows as running it once: no duplicates, and sample use cases changed in between are restored.
- Real users, their profiles and their use cases are identical before and after running the script, and departments are unchanged.
- If a needed department is missing, the script fails and changes nothing.
- Sample employees cannot log in, every Auth text column the script sets is an empty string rather than empty, and the Supabase Users page loads after the script runs.
- Deleting a sample account from the Supabase dashboard also deletes its profile and use cases.
- The login page always shows "Demo Manager"'s email `demo.manager@example.com` and password in a clearly labelled note, and logging in works as before.
- Logging in with those credentials on the deployed site shows Manager review and Dashboard, after the documented role change.
- With only the sample data, the dashboard shows the numbers written in the documentation.
- `README.md` exists with a project description, local setup, loading, re-running and removing the sample data, the Users page hand check, setting up the demo manager, the security warning and the end-to-end checklist.
- The end-to-end check on the deploy preview is recorded in the pull request description with a result for every listed step, and repeated briefly on the live site after merging.
- `CLAUDE.md` mentions the script and documentation.
- `npm test` and `npm run build` pass, also without a `.env`.

## Open Questions

None. These were resolved with the user:

- The documentation goes in a new `README.md` at the repository root, with a short project description, local setup, and the demo data and demo manager steps.
- A re-run restores sample use cases to their original status and comment.
- The script creates the sample accounts in Supabase Auth directly, without a password. Every Auth text column that Supabase Auth reads is set to an empty string, the accounts are safe to delete from the dashboard, and `README.md` includes a hand check that the Users page still loads.
- The demo manager is "Demo Manager" with `demo.manager@example.com` and password `3PDAsL9nX*EhQJ!`. If Supabase rejects the address, the user chooses another clearly fictional one.
- The demo manager has no use cases, so the documented numbers are exact.
- The login page always shows the demo note.
- The checklist lives in `README.md`; the result is recorded in the pull request description. The check runs on the Netlify deploy preview, with a short repeat on the live site after merging.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- The sample data script runs against the in-memory database with the real migrations applied and creates at least 10 use cases covering at least 3 departments, all four statuses, at least 3 AI tools and some manager comments.
- Running the script twice leaves the same number of sample employees, profiles and use cases as running it once.
- A sample use case changed between runs is restored by the second run.
- A real user's profile and use cases, created before the script runs, are unchanged afterwards, and departments are unchanged.
- With a needed department missing, the script fails and leaves the data unchanged.
- The sample accounts the script creates have an empty string, not an empty value, in every Auth text column it sets, and deleting one removes its profile and use cases.
- The documented dashboard numbers match what the app computes from the sample data.
- The login page shows `demo.manager@example.com` and its password, and logging in still submits the entered values.
