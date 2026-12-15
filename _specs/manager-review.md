# Spec for manager-review

branch: claude/feature/manager-review

## Summary

Replace the Manager review placeholder at `/review` with a working page where managers see the use cases of all employees, filter them, change their status and write a short comment. Employees see the saved status and comment in My use cases.

The table, access policies, the trigger that protects the other fields, and the manager-only route already exist, so no database migration is needed.

Out of scope: dashboard numbers, notifications, change history, creating or deleting use cases on this page, editing their other fields, managing departments, searching by text, and pagination.

## Functional Requirements

**List**
- The page shows all use cases from all users, including the manager's own.
- Items are sorted newest first, by creation date. Reviewing an item does not move it.
- Each item shows the author's name, title, problem, AI tool, department, hours saved per week, status and manager comment.
- The department is the one on the use case, not the one on the author's profile.
- An author without a name is shown with a neutral text such as "No name", never as an empty space.

**Filters**
- Managers can filter by status and by department. Each filter starts at "all".
- The filters work separately or combined. Combined, an item must match both.
- The status filter offers the four statuses. The department filter offers the departments from the database, sorted by name.
- One action clears both filters and is available whenever a filter is active.
- The page shows how many use cases are listed, and announces the number when a filter changes.
- Filters are not kept in the page address. They start at "all" again after a refresh or when the manager returns to the page.
- A use case that was saved while listed stays visible with its confirmation, even if its new status no longer matches the status filter. It disappears only when a filter changes or the page reloads.

**Review**
- Managers can change the status of every use case to `Idea`, `Testing`, `In use` or `Rejected`, in any order.
- Managers can add, edit or clear the comment. It is optional for every status, including `Rejected`.
- Spaces around the comment are removed. A comment that is empty or only spaces is saved as no comment.
- A comment can be at most 500 characters, counted after the spaces around it are removed. The form shows the limit and how much of it is used, and a longer comment cannot be saved. The limit is enforced only in the form, not in the database.
- Status and comment of one use case are saved together with an explicit save action. Nothing is saved while the manager is still choosing or typing.
- Saving sends only the status and comment. The save action is available only when something has changed.
- The other fields are shown as plain text and cannot be edited here, also not on the manager's own use cases. Managers edit those in My use cases.
- Each use case is saved on its own. Saving one keeps unsaved changes on the others.
- Unsaved changes are kept while the page is open, also when a filter hides the use case, so they are there again when it reappears. They are lost on a refresh or when the manager leaves the page.
- If two managers review the same use case, the last save wins. There is no warning about changes made by someone else.

**Visibility for employees**
- After a save, the author sees the new status and comment the next time My use cases loads. Live updates are not needed.
- A cleared comment leaves no empty comment area in My use cases.

**Access**
- Only managers can open the page. Employees and logged-out visitors are handled by the existing manager-only access gate, and employees see no link to the page.
- The database refuses employees the use cases and profiles of others, and any change to status or comment, regardless of what the app shows.

**Loading, empty and error states**
- While data loads, the page shows a loading state, not the empty state.
- If there are no use cases at all, the page says so and shows no filters.
- If use cases exist but none match the filters, the page shows a different message with the action to clear the filters.
- If the data cannot be loaded, the page shows an error with a way to retry. It never shows an empty state instead.
- While saving, the action shows that it is in progress and cannot be triggered twice.
- After a successful save, a confirmation appears at that use case and the saved values are shown.
- If saving fails, an error appears at that use case, the chosen status and typed comment are kept, and the manager can try again. Messages contain no technical details.

**Usability**
- The list, filters and review controls work on phone and desktop widths, by keyboard and with a screen reader. Every control has a label that says which use case it belongs to, and save results are announced.
- The design matches the existing pages and reuses their components and styles. No new dependency is added.
- The statuses come from the existing list in `src/lib/`.

## Possible Edge Cases

- The use case was deleted by its author before the manager saves. The database reports success with no rows changed, and the app must not claim that the review was saved. It says that the use case no longer exists.
- The author edits the use case while the manager reviews it. The author's changes are kept, because only status and comment are sent.
- Two managers review the same use case at the same time: the last save wins.
- A saved status no longer matches the active status filter: the item stays visible until a filter changes or the page reloads.
- A filter hides a use case with unsaved changes: the changes are there again when it reappears.
- An existing comment is longer than 500 characters, for example because it was written in the database dashboard: it is shown in full, and the manager must shorten it before saving that use case.
- A comment is exactly 500 characters, or longer only because of spaces around it: it can be saved.
- The logged-in manager loses the manager role while the page is open. Loading then returns only their own use cases, and saving on someone else's changes nothing and must not be shown as a success.
- The author has no name, or two authors have the same name.
- A department has no use cases: choosing it shows the no-matching-results state.
- Titles, problems, names or comments are very long or contain line breaks, long unbroken words or HTML. They are shown as plain text and do not break the layout.
- The manager double-clicks save.
- The session expires, or the connection fails, while loading or saving.
- The user logs out and someone else logs in within the same browser: the first user's data must not be shown.
- The Supabase environment variables are missing: the page shows an error instead of crashing.

## Acceptance Criteria

- A manager sees the use cases of all users, newest first, each with all eight fields listed above.
- Filtering by status, by department and by both shows only matching items, and clearing the filters shows all items again.
- A manager can set each of the four statuses on someone else's use case, and it is still there after a refresh.
- A manager can add, edit and clear a comment, and each change is still there after a refresh.
- A comment of 500 characters can be saved, and one of 501 cannot.
- A use case whose new status no longer matches the status filter stays visible after saving, until a filter changes.
- Unsaved changes on a use case survive hiding it with a filter and showing it again.
- The author sees the saved status and comment in My use cases.
- Nothing on the page can change the title, problem, AI tool, department, hours or author, and the database rejects such a change on someone else's use case.
- An employee who opens `/review` does not see the page, and the database returns them no use cases or profiles of others.
- The loading, empty, no-matching-results and load-error states are distinct, and a failed load can be retried.
- A successful save shows a confirmation. A failed save shows an error and keeps the manager's input.
- Saving a use case that no longer exists is not shown as a success.
- `npm test` and `npm run build` pass, also without a `.env`.

## Open Questions

None. These were resolved with the user:

- A comment can be at most 500 characters. The limit is enforced only in the form, not in the database, because only managers can write comments. No migration is needed.
- A use case that was saved while listed stays visible with its confirmation until a filter changes or the page reloads, even if it no longer matches the status filter.
- Unsaved changes are kept while the page is open, also while a filter hides the use case.
- If two managers review the same use case at the same time, the last save wins.
- Filters are not kept in the page address, so they reset after a refresh.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- The list shows use cases from several authors, newest first, with all fields, and a neutral text for an author without a name.
- Filtering by status, by department and by both shows the right items, and clearing shows all again.
- Loading, empty, no-matching-results and load-error states appear, and retrying after an error loads the list.
- Saving sends only the status and comment for the right use case, and shows the confirmation.
- Clearing a comment, or leaving only spaces, saves no comment.
- A comment of 500 characters can be saved and one of 501 cannot, without sending anything.
- A use case saved with a status outside the status filter stays visible until a filter changes.
- Unsaved changes survive hiding a use case with a filter and showing it again.
- A failed save shows an error and keeps the chosen status and typed comment.
- Saving a use case that no longer exists shows a message instead of success.
- Saving one use case keeps unsaved changes on another.
- An employee who opens `/review` does not see the page, and no use cases are requested for it.
- In the in-memory database, unless `tests/database.test.ts` already covers it: a manager reads all use cases and author names, and changes the status and comment of someone else's; a manager's change to any other field fails and leaves the row unchanged; an employee reads no use cases or profiles of others and cannot change status or comment; the author reads the saved review.
