# Spec for user-authentication

branch: claude/feature/user-authentication

## Summary

Let people sign up with their full name, email and password, log in and log out, using Supabase Auth. Pages behind login are closed to logged-out visitors, and the manager pages are closed to employees. The existing placeholder Login and Sign-up pages become working forms, and the navigation shows only what the current user can use.

Redirects and hidden links are only for usability. The database rules from `database-schema-and-security` remain the actual protection.

Out of scope: password reset, social login, email confirmation, profile editing, choosing a department at sign-up, and the content of My use cases, Manager review and Dashboard, which stay placeholders.

## Functional Requirements

**Sign-up**
- The form asks for full name, email and password. All three are required, and a full name of only spaces counts as missing.
- The password needs at least 8 characters, with no other rules. The form shows this rule before the user submits.
- The form offers no role or department choice. Every new user is an `employee`, set by the database.
- The full name is sent in the sign-up metadata as `full_name`, so the existing database trigger saves it on the profile.
- Email confirmation is off in Supabase, so a successful sign-up logs the user in immediately and opens My use cases.
- The page links to the login page.

**Log in and log out**
- The login form asks for email and password, both required. A successful login always opens My use cases, for employees and managers, even if the user first opened another protected page.
- The page links to the sign-up page.
- Every logged-in user can log out from the navigation. Logging out ends the session in this browser and opens the login page.

**Session**
- The session survives a page refresh and opening the app in a new tab.
- While the session and role are being checked, the app shows a loading state. It must not briefly show a protected page, the login form or the wrong navigation.
- Logging out, or a session that ends for another reason, also closes the protected pages in other open tabs of the same browser.

**Page access**

| Page | Logged out | Employee | Manager |
| --- | --- | --- | --- |
| `/` | To `/login` | To `/use-cases` | To `/use-cases` |
| `/login`, `/signup` | Shown | To `/use-cases` | To `/use-cases` |
| `/use-cases` | To `/login` | Shown | Shown |
| `/review`, `/dashboard` | To `/login` | To `/use-cases` | Shown |
| Unknown address | Not-found page | Not-found page | Not-found page |

- Redirects do not trap the browser's back button.
- The role comes from the user's row in `profiles`, never from the sign-up metadata, which users can influence.

**Navigation**

| Link | Logged out | Employee | Manager |
| --- | --- | --- | --- |
| Login, Sign-up | Yes | No | No |
| My use cases, Log out | No | Yes | Yes |
| Manager review, Dashboard | No | No | Yes |

**Messages**
- Wrong credentials: say that the email or password is incorrect, without revealing which one.
- Email already in use: say so, and point to the login page.
- Weak password: say that it needs at least 8 characters.
- Missing or invalid fields: say which field and what is wrong.
- Any other failure, such as no connection, too many attempts or missing Supabase settings: show an understandable message, not raw technical text. The user can try again.
- After an error, the entered name and email stay in the form.

**Forms**
- While a request is running, the form shows it and cannot be submitted again.
- Every field has a visible label, the forms work with the keyboard alone, and errors are announced to screen readers.
- Browsers and password managers can recognize the fields, including the difference between a new and an existing password.

**Setup outside the code**
- Email confirmation must be turned off, and the minimum password length set to 8, by hand in the Supabase dashboard. The existing migrations must already have been run. This feature needs no new migration.

## Possible Edge Cases

- The role cannot be loaded, for example because the connection drops. The app shows an error with a way to retry and to log out, and does not treat the user as a manager.
- A logged-in user has no profile row. The app shows the same error instead of loading forever.
- A manager is changed back to employee, or the reverse, while logged in. The app shows the new role after a refresh at the latest, and the database applies it immediately.
- An account is deleted while its session is still stored in the browser.
- One user logs out and another logs in on the same browser. Nothing from the first user, such as their role, may remain.
- Logging out fails because there is no connection. The user must still be logged out in this browser.
- The email has spaces around it or different capital letters.
- The password starts or ends with spaces. It is sent exactly as typed.
- The user submits twice quickly, or presses Enter while a request is running.
- Email confirmation is still on in Supabase by mistake, so sign-up succeeds without a session. The user sees a clear message instead of a form that appears to do nothing. In this setting, Supabase may also not report an email that is already in use.
- The Supabase variables are missing. The app still opens, and the login and sign-up pages show an error instead of a blank page.
- A protected address is opened with a trailing slash, query string or hash.

## Acceptance Criteria

- [ ] A new user can sign up with full name, email and password, and lands on My use cases already logged in.
- [ ] The new user's profile has the entered full name and the role `employee`.
- [ ] The sign-up form has no role or department field.
- [ ] The sign-up form shows the 8-character password rule before the user submits, and rejects shorter passwords.
- [ ] An existing user can log in, and can log out from the navigation.
- [ ] Refreshing a protected page keeps the user logged in and on that page, without briefly showing another page.
- [ ] Every row of the page access table works, including when the address is typed directly.
- [ ] The navigation shows exactly the links in the navigation table for each kind of visitor.
- [ ] Wrong credentials, an email already in use and a weak password each show their own clear message.
- [ ] A failure to load the role shows an error with retry and log out, and gives no access to the manager pages.
- [ ] The forms cannot be submitted twice, and work with the keyboard and a screen reader.
- [ ] With the Supabase variables missing, the app still opens and shows an understandable error.
- [ ] No `service_role` key or other secret is in the repository.
- [ ] `npm test` and `npm run build` pass without a `.env` file.

## Open Questions

None open. Decisions made:

- **After login:** always open My use cases. Returning to the page the user first opened can be added later.
- **Password length:** at least 8 characters and no other rules, also set in the Supabase dashboard, so that the form and Supabase agree. The sign-up form shows the rule before the user submits.
- **Navigation label:** the link stays "Manager review", which matches the page title.
- **User's name:** the navigation does not show it.

## Testing Guidelines

Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- Signing up sends the full name, email and password, sends no role, and opens My use cases.
- Logging in opens My use cases, and logging out opens the login page.
- Wrong credentials, an email already in use, a weak password and a connection failure each show the right message and keep the entered email.
- The sign-up form shows the password rule before submitting, and rejects a password of 7 characters without sending a request.
- Missing fields and a blank full name are rejected without sending a request.
- A form cannot be submitted again while a request is running.
- Sign-up that returns no session shows a message.
- Every row of the page access table, for a logged-out visitor, an employee and a manager.
- The navigation shows the right links for a logged-out visitor, an employee and a manager.
- A stored session keeps the user on the page they opened, and a loading state is shown while it is being checked.
- A failed role check or a missing profile shows an error and does not open the manager pages.
- After a manager logs out and an employee logs in, the manager links are gone.
- The app still opens when the Supabase variables are missing.

Update the existing page and navigation tests, which currently expect every page to be open to everyone. Tests use a simulated Supabase client and must not need a `.env` file or the hosted project. The database tests already cover that sign-up always creates an employee.

Check these by hand on the hosted project, with email confirmation turned off and the minimum password length set to 8:
- Sign up, and check the new profile's name and role in the Supabase dashboard.
- Refresh a protected page, then log out and log in again.
- Sign up again with the same email, and try a weak password and a wrong password.
- Change the user's role to `manager` in the dashboard, refresh, and open Manager review and Dashboard.
