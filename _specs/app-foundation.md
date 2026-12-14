# Spec for app-foundation

branch: claude/feature/app-foundation

## Summary

Set up the base web app that every later feature builds on: a Vite, React and TypeScript project styled with Tailwind CSS, with client-side routing, a configured Supabase client and a working test runner. The app has a shared layout (header, navigation, footer), a placeholder page for each planned screen and a not-found page. It can be deployed to Netlify, where opening or refreshing any page works.

Out of scope: authentication, route protection, role-based navigation, database tables or migrations, and real page content.

## Functional Requirements

**Project setup**
- The app uses the stack in `CLAUDE.md`: Vite, React, TypeScript in strict mode, React Router, Tailwind CSS, supabase-js, Vitest and React Testing Library. No other runtime libraries are added without asking.
- The commands listed in `CLAUDE.md` work: install, dev, test (runs once and exits), build (type-checks, then builds) and preview.
- Source code follows the `CLAUDE.md` folder structure. All tests live in `tests/`.

**Shared layout**
- Every page, including not-found, appears inside the same layout.
- The header shows the app name, "AI Use-Case Tracker", which links to the home route.
- The navigation area links to all five placeholder pages and marks the current page, both visually and for assistive technology.
- The footer links to the GitHub repository: https://github.com/tomeaicat-pixel/ai-usage-tracker
- The layout is usable on phone and desktop widths, and by keyboard.

**Pages**
- Each placeholder page has its own URL, a heading with its name and a short note that the content is coming later:

| Page | Path |
| --- | --- |
| Login | `/login` |
| Sign-up | `/signup` |
| My use cases | `/use-cases` |
| Manager review | `/review` |
| Dashboard | `/dashboard` |

- The home route `/` leads to My use cases.
- Any unknown path shows the not-found page, with a link back to the home route.

**Netlify**
- Opening or refreshing any app URL directly serves the app instead of a Netlify 404, using the redirect rule in `CLAUDE.md`.

**Supabase configuration**
- One shared Supabase client is set up in `src/lib/`. It reads its URL and anon key only from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- If either variable is missing or empty, pages keep working until Supabase is first used. That first use then fails with an error that names the missing variable.
- `.env` is git-ignored. `.env.example` is committed and lists both names with no values.
- No page requests data from Supabase in this feature.

## Possible Edge Cases

- `.env` is missing, or a variable is present but empty.
- A nested unknown path, such as `/use-cases/unknown/path`, is opened directly. It must show the not-found page with its styles and scripts loaded.
- A known path has a trailing slash, a query string or a hash.
- The browser back button is used after `/` has led to My use cases. The user must not get stuck in a loop.
- The navigation does not fit on one line on a narrow screen.
- Tests or the production build run on a machine with no `.env`.
- Because unknown paths also serve the app, Netlify returns status 200 for them. The not-found page is shown by the app itself.

## Acceptance Criteria

- [ ] On a fresh clone, after installing and filling in `.env`, the app starts locally and shows the shared layout.
- [ ] `npm test` and `npm run build` both pass, including without a `.env` file.
- [ ] All five placeholder pages open from the navigation without a full page reload, and the current page is marked.
- [ ] `/` leads to My use cases.
- [ ] An unknown path shows the not-found page inside the shared layout, and its link leads home.
- [ ] The footer link on every page opens the correct GitHub repository.
- [ ] At a 360px wide screen, all navigation links are reachable and the page does not scroll sideways.
- [ ] On the Netlify deploy preview, before merging, refreshing each of the five pages and one nested unknown path loads the app, not a Netlify 404.
- [ ] Git ignores `.env`, and `.env.example` contains only the two variable names with no values.
- [ ] With no `.env`, every page still opens, and first use of Supabase gives an error naming the missing variable.
- [ ] No Supabase keys or other secrets appear in the repository.
- [ ] No authentication, migrations or real page content were added.

## Open Questions

None open. Decisions made:

- **Paths:** the paths in the table above are confirmed.
- **Home route:** `/` leads to My use cases.
- **Missing Supabase variables:** pages keep working until Supabase is first used, then the error names the missing variable.
- **Netlify:** the site is not connected yet. The user connects it just before opening the pull request, and checks refreshing on the deploy preview before merging.

## Testing Guidelines

Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- Each of the five paths shows its own page heading inside the shared layout.
- `/` leads to My use cases.
- An unknown path, including a nested one, shows the not-found page with a working link home.
- Clicking a navigation link changes the page and marks that link as current.
- The footer link points to the correct GitHub repository URL.
- With a missing or empty Supabase variable, pages still render, and first use of Supabase gives an error that names the variable.
- The Netlify redirect rule is present, since a lost rule would only be noticed after deploying.

Tests must not need a real `.env` file or contact Supabase. Check the refresh behavior on Netlify and the narrow-screen layout by hand.
