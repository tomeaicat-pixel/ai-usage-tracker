# Spec for manager-dashboard

branch: claude/feature/manager-dashboard

## Summary

Replace the Dashboard placeholder at `/dashboard` with a manager-only page that shows how much time AI saves the company. It shows four groups of numbers: total hours saved per week, the number of use cases per status, hours saved per week by department, and the most used AI tools.

The page uses simple cards and tables, no charts. Every number follows one card convention, so more numbers can be added later without changing the layout. The numbers are computed from the current data each time the page is opened.

The table, access policies and the manager-only route already exist. The numbers are computed in the app from the loaded use cases, so no database migration is needed.

Out of scope: date ranges, exports, trends over time, charts, filters, drilling down into the use cases behind a number, and live updates while the page is open.

## Functional Requirements

**Total hours saved**
- One card shows the total hours saved per week, the sum of `hours_saved_per_week` over all use cases with status `In use`.
- Its label says that only use cases with status `In use` are counted, for example "Hours saved per week (use cases In use)".

**Use cases by status**
- The page shows the number of use cases for each of the four statuses: `Idea`, `Testing`, `In use`, `Rejected`.
- All four are always shown, in that order, including statuses with zero use cases.
- The label says that these count use cases of all employees.

**Hours saved by department**
- A table lists hours saved per week by department, using the department on the use case, not the one on the author's profile.
- Only use cases with status `In use` are counted, so the department rows add up to the total hours card.
- The label states both rules: only `In use`, grouped by the use case's department.
- Each row shows the department name, its hours saved per week and its number of `In use` use cases.
- Every department is listed, including those with 0 hours and 0 use cases.
- Rows are sorted by hours, highest first, then by department name.

**Most used AI tools**
- A table ranks the AI tools by number of use cases, counting use cases of every status.
- The label says that use cases of every status are counted.
- Every AI tool is listed, including those with 0 use cases.
- Rows are sorted by number of use cases, highest first. Tools with the same number are ordered as in the shared tool list in `src/lib/`.

**Card convention**
- Every number or table sits in a card with the same structure: a title, a short line saying what it counts, and the value or table.
- Adding another number later means adding another card, without changing the existing ones.

**Numbers**
- The numbers match the data in the database when the page is opened. Nothing is cached between visits, so a change made elsewhere, such as a review, shows the next time the page is opened or refreshed.
- The numbers are computed in the app from the loaded use cases and departments. Only the columns the numbers need are loaded.
- All use cases are loaded, page by page, so none beyond Supabase's row limit for a single request are missed.
- Hours are shown with up to two decimals and no trailing zeros: 1.25 stays 1.25, 3.0 shows as 3, 0.1 + 0.2 shows as 0.3.
- The page shows no load time and has no refresh action of its own. Reloading the page or opening it again loads the latest numbers.
- The statuses, AI tools and their order come from the existing lists in `src/lib/`.

**Access**
- Only managers can open the page. Employees and logged-out visitors are handled by the existing manager-only access gate, and employees see no link to the page.
- The database already returns employees only their own use cases, so an employee cannot see company-wide numbers regardless of what the app shows.

**Loading, empty and error states**
- While data loads, the page shows a loading state, not zeros or the empty state.
- If there are no use cases at all, the page says so instead of showing empty tables.
- If use cases exist but none are `In use`, the total shows 0 and a short note says that no use cases are in use yet. The status counts, department table (all at 0) and tool ranking are shown as usual.
- If the data cannot be loaded, the page shows an error with a way to retry. It never shows zeros or an empty state instead. Messages contain no technical details.

**Usability**
- The page works on phone and desktop widths, by keyboard and with a screen reader. Tables have proper headers, and each card's label is linked to its value.
- The design matches the existing pages and reuses their components and styles. No new dependency is added.

## Possible Edge Cases

- No use cases at all.
- Use cases exist, but none are `In use`.
- A status or tool has zero use cases.
- Two departments have the same hours (sorted by name), or two tools the same count (sorted in the shared list order).
- No departments exist: the department table says so.
- Hours with decimals that add up to floating point noise, for example 0.1 + 0.2.
- A use case `In use` with 0 hours saved: it counts in the status card and department use case count but adds nothing to the hours.
- A use case's department differs from its author's profile department: the use case's department is used.
- A department name is very long or contains HTML: shown as plain text without breaking the layout.
- More use cases than Supabase returns in a single request: all pages are loaded and every use case is counted. A failure on any page shows the error state, never partial numbers.
- The logged-in manager loses the manager role while the page is open: a reload then shows only their own use cases, which is the database's protection.
- The session expires, or the connection fails, while loading.
- The user logs out and someone else logs in within the same browser: the first user's numbers must not be shown.
- The Supabase environment variables are missing: the page shows an error instead of crashing.

## Acceptance Criteria

- A manager opening `/dashboard` sees the total hours card, the four status counts, the department table and the tool ranking, each with a label that says what it counts.
- The total equals the sum of hours of all `In use` use cases, and the department rows add up to it.
- A use case's hours count under its own department, not its author's profile department.
- All four statuses are shown, with zero where none exist.
- Every department is listed, including those with 0, sorted by hours then name.
- Every AI tool is listed, including those with 0, sorted by count with ties in the shared list order.
- Use cases beyond the first page of results are counted.
- After a use case's status changes, opening the dashboard again shows the updated numbers.
- Hours show with up to two decimals and no trailing zeros.
- The loading, empty, nothing-in-use and load-error states are distinct, and a failed load can be retried.
- An employee who opens `/dashboard` does not see the page.
- `npm test` and `npm run build` pass, also without a `.env`.

## Open Questions

None. These were resolved with the user:

- Every department is listed, including those with 0 hours, sorted by hours, highest first, then by name.
- Every AI tool is listed, including those with 0 use cases, sorted by count, highest first, with ties in the shared list order.
- The numbers are computed in the app, with no migration. Only the needed columns are loaded, and all pages of results are loaded so nothing beyond Supabase's row limit is missed.
- Hours are shown with up to two decimals and no trailing zeros.
- The department table keeps the number of `In use` use cases per department.
- The page shows no load time and has no refresh button.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- With use cases of several statuses, departments and tools, the total counts only `In use` hours and the department rows add up to it.
- Department hours use the use case's department, not the author's profile department.
- All four statuses are shown, including zeros.
- Every department and every AI tool is listed, including zeros. Departments sort by hours then name; tools by count, with ties in the shared list order.
- The tool ranking counts every status.
- Hours show with up to two decimals and no trailing zeros, and decimal sums show without floating point noise.
- Use cases spread over more than one page of results are all counted, and a failed later page shows the error state.
- Loading, empty, nothing-in-use and load-error states appear, and retrying after an error loads the numbers.
- Opening the page again after a status change shows the new numbers.
- An employee who opens `/dashboard` does not see the page, and no use cases are requested for it.
