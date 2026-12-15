# Spec for password-toggle-and-demo-fill

branch: claude/feature/password-toggle-and-demo-fill

## Summary

Two small usability additions to the login and sign-up pages, asked for before submission:

1. Every password field gets an eye button, so the user can show the password they typed to check it, and hide it again.
2. The demo manager box on the login page gets a button that fills in the demo manager's email and password with one click, so a grader does not have to copy them.

No change to authentication rules, the database or any other page.

## Functional Requirements

**Show and hide password**
- Every password field in the app (login and sign-up) has a button at the right end of the field.
- The password is hidden by default. Clicking the button shows it as plain text, and clicking again hides it.
- The button shows an eye icon while the password is hidden and a crossed-out eye while it is shown.
- The button's accessible name says what it does: "Show password" or "Hide password", and it reports its state with `aria-pressed`.
- The button never submits the form, and the typed password is kept when toggling.
- The button is reachable by keyboard and has the same focus ring as other controls.
- The field's label, hint, error and `autocomplete` value stay as they are.

**Fill in the demo manager**
- The "Demo manager account" box on the login page has a button "Fill in demo manager login".
- One click puts `DEMO_MANAGER.email` and `DEMO_MANAGER.password` from `src/lib/demo.ts` into the Email and Password fields. It does not log in: the user still clicks "Log in".
- Earlier field errors and the login failure message are cleared when the fields are filled in.
- The email and password stay visible as text in the box, as the homework requires.

## Possible Edge Cases

- The user typed something before clicking the fill button: it is replaced.
- The password is shown, then the fill button is used: the field returns to hidden.
- The setup is missing (no Supabase variables): the fill button still fills in, and logging in still shows the setup message.

## Acceptance Criteria

- Login and sign-up each have one "Show password" button. It toggles the field between `password` and `text` without losing the value.
- After clicking "Fill in demo manager login" and then "Log in", the demo manager is logged in and sees Manager review and Dashboard.
- `npm test` and `npm run build` pass.

## Open Questions

- Should the fill button also log in? No: it only fills in, so the grader sees what is used and can still test the login step.
- New dependency for icons? No: two small inline SVG icons.

## Testing Guidelines

Create tests in `tests/auth.test.tsx` for:
- the password is hidden by default, and the toggle shows and hides it, keeps the value and changes its name and `aria-pressed`;
- toggling does not submit the form;
- the sign-up password field has the toggle too;
- the fill button fills in the demo manager's email and password, replaces earlier input, clears errors, and the following login opens the manager's pages.
