# Spec for screenshot-attachment

branch: claude/feature/screenshot-attachment

## Summary
Employees can attach one image, such as a screenshot, to a use case. The image is stored in a private Supabase Storage bucket. Only the author of the use case and managers can view it. Nobody else can see, list, replace or delete it, which the database enforces with Storage policies, not the app.

## Functional Requirements
- The Add use case and Edit use case forms get an optional "Screenshot (optional)" field for one image file.
- Allowed types: PNG, JPEG, WebP and GIF, up to 5 MB. The form rejects other files with its own message before uploading, and the bucket rejects them too.
- On the edit form, an existing screenshot is shown as a preview with a "Remove screenshot" option. Choosing a new file replaces it.
- My use cases and Manager review show a small preview of the screenshot on each use case that has one. Clicking it opens the full image in a new tab.
- A new nullable column `use_cases.screenshot_path` holds the image's path in the bucket. The path always starts with the author's user id as its folder, which the database checks.
- A private bucket `use-case-screenshots` with a 5 MB limit and the allowed image types.
- Storage policies:
  - a user can upload, view and delete files only in their own folder;
  - managers can view files that are attached to a use case;
  - logged-out visitors can do nothing.
- Images are shown through signed links that expire after one hour, never public links.
- Replacing or removing a screenshot, or deleting the use case, also deletes the old file. If that deletion fails, the use case change still counts as saved.
- Managers cannot change a screenshot on other people's use cases, because the existing trigger lets them change only status and comment.
- The dashboard, its numbers and the sample data do not change.

## Possible Edge Cases
- A file that is too large or not an image: a message under the field, nothing is uploaded.
- The upload succeeds but saving the use case fails: the uploaded file is deleted again, and the form shows its usual error.
- The preview link cannot be loaded or has expired: a short message instead of the image, with a way to try again.
- An employee points `screenshot_path` at someone else's folder through the API: the database rejects it.
- An employee asks Storage for a colleague's file: Storage refuses.
- A deleted account leaves its files in the bucket. Nobody can view them, because they are no longer attached to a use case. Removing them is left to the dashboard.

## Acceptance Criteria
- An employee can add a use case with a screenshot, see its preview in My use cases, replace it, remove it, and delete the use case.
- A manager sees the preview on Manager review and can open the full image.
- Another employee cannot view, list, replace or delete someone else's screenshot through the API.
- Logged-out visitors cannot reach any file.
- All existing tests pass, and `npm run build` passes.

## Open Questions
- None. Resolved with the user: one image per use case, private bucket, author and managers only.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- Database: the bucket is private with its limits; the author can upload and read in their own folder; another employee cannot read, upload into, or delete from it; a manager can read an attached file but not an unattached one; visitors can do nothing; `screenshot_path` must start with the author's folder; a manager cannot change the screenshot of someone else's use case.
- App: adding with a screenshot uploads it and saves its path; a too-large or non-image file shows a message and uploads nothing; a failed save deletes the uploaded file; editing can replace and remove the screenshot and deletes the old file; deleting a use case deletes its file; the previews appear on My use cases and Manager review.
