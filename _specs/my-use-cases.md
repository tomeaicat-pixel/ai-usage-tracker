# Spec for my-use-cases

branch: claude/feature/my-use-cases

## Summary

Replace the My use cases placeholder at `/use-cases` with a working page where logged-in employees and managers list, create, edit and delete their own use cases. The page shows only the logged-in user's items, also for managers, whose database access covers everyone's. Status and manager comment are visible but read-only.

The tables, constraints, access policies and the route's login protection already exist, so no database migration is expected.

Out of scope: manager review (changing status, writing comments, seeing other people's use cases), the dashboard, managing departments, and searching, filtering or paginating the list.

## Functional Requirements

**List**
- The page shows only use cases created by the logged-in user. The request itself filters by user, because managers can read every row.
- Items are sorted newest first, by creation date. Editing an item does not move it.
- Each item shows its title, AI tool, hours saved per week, status and, if there is one, the manager comment. Items without a comment show no empty comment area.
- Each item has edit and delete actions, and the page has an action to add a use case.

**Create and edit form**
- The form opens on its own pages: `/use-cases/new` to create and `/use-cases/<id>/edit` to edit. Both require login, and the back button and refresh work on them.
- Creating and editing use the same form, with these fields:

| Field | Input | Rules |
| --- | --- | --- |
| Title | Single-line text | Required, not only spaces |
| Problem it solves | Multi-line text | Required, not only spaces |
| AI tool | Dropdown: ChatGPT, Claude, Copilot, Gemini, Other | Required |
| Department | Dropdown loaded from the database, sorted by name | Required |
| Hours saved per week | Number | Required, a real number, 0 or more, decimals allowed, no upper limit |

- When creating, no AI tool or department is preselected, so the user makes a deliberate choice.
- When editing, the form starts with the saved values.
- Invalid fields show a message next to the field, and nothing is sent until they are corrected.
- The user can cancel without saving, which leads back to the list.
- After saving, the user returns to the list, which shows the new or changed item.
- Owners can edit and delete their use cases in every status, also after a manager has reviewed them.

**Access to the edit page**
- The edit page loads and saves only the logged-in user's own use cases. Both requests filter by user, because managers can read and update other people's rows.
- If the id belongs to someone else, does not exist or is not valid, the page shows the same "use case not found" message with a link back to My use cases, and no form. This also applies to managers. The message does not reveal which of the three it is.
- A use case that fails to load for another reason, such as a lost connection, shows an error with a way to retry instead.

**Status and manager comment**
- New use cases start with status `Idea` and no manager comment.
- Neither can be entered or changed on this page, also not by managers on their own items.
- Saving an edit sends only the form fields, so the status and comment stay as they are, including when a manager changed them while the form was open.

**Delete**
- Deleting asks for confirmation and names the use case. Cancelling changes nothing.
- After a confirmed delete, the item disappears from the list. Deletion is permanent.

**Loading, empty and error states**
- While use cases load, the page shows a loading state, not the empty state. The edit page also shows a loading state until the use case is loaded.
- A user without use cases sees a short explanation and the action to add the first one.
- If the list cannot be loaded, the page shows an error with a way to retry. It never shows the empty state instead.
- If departments cannot be loaded, or there are none, the form says so and cannot be submitted. A failed load can be retried.
- While saving or deleting, the action shows that it is in progress and cannot be triggered twice.
- If saving fails, the form stays open with everything the user typed. The exception is a use case that no longer exists, which shows the not found message. If deleting fails, the item stays in the list. Both show a clear message without technical details.

**Usability**
- The list, form and delete confirmation work on phone and desktop widths, by keyboard and with a screen reader. Fields have labels, errors are linked to their fields, and results are announced.
- The design matches the existing pages and reuses their components and styles. No new dependency is added.
- The allowed AI tools and statuses, with their types, are defined in one place under `src/lib/` and match the database constraints.

## Possible Edge Cases

- A manager opens the page: other people's use cases never appear, and opening the edit address of one shows the not found message.
- The use case was deleted in another tab, or with the database dashboard, before the user saves or deletes it. The database then reports success with no rows changed, and the app must not claim that an edit was saved. Saving shows the not found message.
- A manager changes the status or comment while the owner is editing.
- A department is removed between loading the form and saving it.
- The user double-clicks save or delete.
- Hours are 0, a decimal such as 1.5, negative, empty, not a real number (text, `NaN` or infinity, also from a value too large to represent), or above 168, which is valid because a use case can save time for a whole team. Decimal commas (1,5) depend on the browser's language.
- Titles, problems or comments are very long or contain line breaks, long unbroken words or HTML. They are shown as plain text and do not break the layout.
- The session expires while the form is open.
- The connection fails while loading, saving or deleting.
- The user logs out and someone else logs in within the same browser: the first user's items must not be shown.
- The Supabase environment variables are missing: the page shows an error instead of crashing.

## Acceptance Criteria

- An employee can create a use case with valid values, and it appears at the top of the list with status `Idea`.
- An employee can edit every form field of their own use case, and the changes are still there after a refresh.
- Editing a use case that has status `In use` and a manager comment leaves both unchanged.
- Deleting asks for confirmation. Confirming removes the use case for good, and cancelling keeps it.
- A manager sees only their own use cases on this page, although other people's exist.
- The form cannot be submitted with an empty or spaces-only title or problem, without an AI tool or department, or with empty or negative hours. Hours of 0, 1.5 and 500 are accepted, and values that are not real numbers are rejected.
- Opening the edit address of someone else's use case, an unknown id or an invalid id shows the same not found message with a link back to My use cases, for employees and managers.
- The department dropdown shows the departments from the database, sorted by name.
- Status and manager comment are visible in the list, and nothing on the page can change them.
- Loading, empty and error states appear as described, and a failed load can be retried.
- A failed save keeps the user's input.
- `npm test` and `npm run build` pass, also without a `.env`.

## Open Questions

None. These were resolved with the user:

- The form opens on its own pages, `/use-cases/new` and `/use-cases/<id>/edit`.
- Owners can edit and delete their use cases in every status. An owner can therefore change the hours of an `In use` item, and with them the company totals, without a new review.
- Hours have no upper limit, because the project brief says "0 or more" and a use case can save time for a whole team. Values that are not real numbers are rejected.
- The list does not show the department or the problem. They are visible in the edit form.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- The list requests only the logged-in user's use cases, newest first, also for a manager.
- The list shows title, AI tool, hours, status and manager comment, and no comment area when there is none.
- Loading, empty and error states appear, and retrying after an error loads the list.
- The form rejects missing, spaces-only and negative values without sending anything, rejects hours that are not a real number, and accepts 0, decimal and large hours.
- Creating sends the form values with the user's id, and no status or manager comment.
- Editing starts with the saved values and sends only the form fields.
- A manager who opens the edit address of someone else's use case sees the not found message and no form, and the request filters by the manager's own user id.
- An unknown id and an invalid id show the same not found message, with a link back to My use cases.
- Saving filters by user, and saving a use case that no longer exists shows the not found message instead of success.
- A failed save shows an error and keeps the user's input.
- Deleting happens only after confirmation, and a failed delete keeps the item in the list.
- The form cannot be submitted when departments fail to load.
- In the in-memory database: an owner's edit of the form fields keeps the status and manager comment, unless `tests/database.test.ts` already covers it.
