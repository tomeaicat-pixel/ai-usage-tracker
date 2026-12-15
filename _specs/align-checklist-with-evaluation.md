# Spec for align-checklist-with-evaluation

branch: claude/feature/align-checklist-with-evaluation

## Summary

The final step before submission. The homework ("AI Use-Case Tracker: Project Spec") is graded pass/fail with an 11-item evaluation checklist, run on the live Netlify site. A browser run of our README checklist on deploy preview 8 passed every step, and no bugs were found. Two gaps remain, both in documentation:

1. `README.md` presents the sample-data numbers (19.25 hours and so on) as *the* expected dashboard result. They only hold on a database with nothing but the sample data. The homework's rule is "the dashboard shows numbers that match the data", and a grader adds their own use cases, so the numbers will differ during grading, and that is correct.
2. Our end-to-end checklist misses two of the homework's 11 checks:
   - "The manager can filter by status and department."
   - "Back in the employee account, the new status and comment are visible."

This feature rewrites the README checklist to follow the homework's 11 checks in their order. It reframes the dashboard check as "the numbers match the use cases in Manager review", and confirms that automated tests cover the two missing checks.

Out of scope: any change to app behaviour, migrations or the sample data script. A real bug found along the way is reported to the user before anything is fixed.

## Functional Requirements

**End-to-end checklist in README.md**
- The checklist has exactly one step per homework evaluation item: 11 steps, numbered and in this order, each headed with the homework's wording:
  1. The URL opens over https and the login page loads without errors
  2. A new user can sign up, log in and log out
  3. As an employee, a new use case can be created and appears in My use cases with status Idea
  4. The employee can edit and delete their own use case
  5. The employee does not see use cases created by other users
  6. The demo manager can log in and sees all use cases, including the grader's
  7. The manager can filter by status and department, change a status and add a comment
  8. Back in the employee account, the new status and comment are visible
  9. The dashboard shows numbers that match the data
  10. Refreshing any page does not return a 404
  11. The footer links to the GitHub repository
- In step 3, the test employee creates **two** use cases, and both show status `Idea`. One is edited and deleted in step 4. The other is kept for steps 6 to 8.
- Each step says what to do and what the grader should see, in the same short style as now.
- Step 6: the demo manager sees the test employee's kept use case among all the others.
- Step 7, **manager filters and review**. As the demo manager on Manager review:
  - filter by a status, then by a department, then by both;
  - only matching use cases are listed, and the count updates;
  - "Clear filters" shows all use cases again.
  
  The sample data makes this concrete: for example, status `In use` lists 6 sample use cases, and department `Sales` lists 4.
  
  Then the manager changes the status of the test employee's kept use case and adds a comment.
- Step 8, **employee sees the review**. The grader logs back in as the test employee. My use cases shows the new status and the manager's comment on the kept use case.
- Step 9 uses the dashboard check described below. Step 10 covers refreshing on every route, including an edit page and an unknown address. Step 11 checks that the footer link opens `https://github.com/tomeaicat-pixel/ai-usage-tracker`.
- Content of today's steps that has no homework item of its own is folded into the matching item. For example, the wrong-password message goes into step 2, and "Use case not found" for another person's use case goes into step 5.
- The cleanup instructions after the checklist stay: delete the test account in Supabase, then re-run `supabase/demo/sample-data.sql`.

**Dashboard numbers in README.md**
- The full expected numbers table stays. It is clearly labelled as valid **on a database with only the sample data**: right after loading or re-running the sample script, with no other use cases.
- The checklist's dashboard check is: *the dashboard numbers match the use cases listed in Manager review*. The total hours equal the sum of the hours of the use cases with status `In use`, and each status count equals the number of use cases with that status. The status filter on Manager review is a practical way to count.
- The before/after example stays as the way to verify that the numbers follow the data. Changing one use case with 2 hours from another status to `In use` raises the total by exactly 2 hours. For example, "Reviewing scripts before they run", the sample IT `Copilot` `Idea` case, takes the total from 19.25 to 21.25 on sample-only data. Its department's hours also rise by 2, and the status counts shift by one.
- A short note explains that the grader's own use cases change the numbers and that this is expected.

**Test coverage review**
- Confirm that `tests/` covers:
  - the manager filters (by status, by department, both, and clearing);
  - an employee seeing the status and comment a manager saved on their use case, in the database (the author can read the review) and in My use cases (status and comment shown).
- Add tests only where a gap is found. Current finding: `tests/manager-review.test.tsx` covers the filters. `tests/database.test.ts` covers the author reading a manager's review, and `tests/use-cases.test.tsx` covers My use cases showing status and comment. If the review confirms this, no new tests are added and the pull request says so.

**Sample data confirmation**
- Confirm, and say so in the pull request, that re-running `sample-data.sql` resets "Reviewing scripts before they run" to `Idea` and clears its manager comment. The same goes for any other sample use case changed during testing. Use cases created by real users are not touched: they must be deleted by hand, as the README cleanup says.

**Production URL**
- The production URL is `https://ai-usage-tracker-gdp6.netlify.app/`, and the README checklist names it as the site to check.
- Resolved: production was behind Netlify visitor protection, and the user turned it off.
  - Since then, every route, including an unknown address, returns 200 to an ordinary visitor, and http redirects to https.
  - The deployed build is the one after PR #8.
  - It uses only the publishable key, and the footer link is correct.
- This was checked over HTTP only. The 11 items still need a run in a private browser window, after this feature is merged.

**Documentation upkeep**
- `CLAUDE.md` changes only if a rule or structure changes. No change is expected.

## Possible Edge Cases

- The homework's wording for an item covers several of our current steps, or one of our steps covers several homework items: the README follows the homework's grouping, so a grader can tick items one to one.
- The grader's two test use cases in step 3: only one is deleted, so the kept one still counts on the dashboard in step 9, which is correct.
- The grader runs the checklist on a database that already has their own use cases: every dashboard check is still verifiable, because it compares against Manager review, not fixed numbers.
- The grader reviews a use case that is not 2 hours, or that is already `In use`: the README says the total changes by that use case's hours, and only when it moves into or out of `In use`.
- The employee's test use case is deleted before the review step: the "employee sees the review" step cannot run. The step order prevents this.
- The filters show a saved use case until a filter changes (existing behaviour). The README does not claim otherwise.
- Netlify visitor protection is turned on again for production: the grader gets 401. The final private-window run catches this.
- Re-running the sample script while real test use cases still exist: the numbers stay above the sample-only baseline until those are deleted by hand.

## Acceptance Criteria

- The README checklist has 11 steps in the homework's order, including manager filters and "employee sees the new status and comment".
- The sample-data numbers are labelled as valid on a database with only the sample data. The dashboard check compares against Manager review, with the before/after delta as verification.
- The pull request states which tests cover the filters and the employee-sees-review flow, and whether any were added.
- The pull request confirms that re-running the sample script resets the reviewed sample use case's status and comment.
- No change to app code, migrations or `supabase/demo/`.
- `npm test` and `npm run build` pass, also without a `.env`.
- The README names the production URL `https://ai-usage-tracker-gdp6.netlify.app/`, and the final 11-item check runs there in a private browser window.
- The pull request is merged only after the user's OK.

## Open Questions

None. These were resolved with the user:

- The 11 homework evaluation items, word for word and in order, are listed under Functional Requirements, and the README follows them one to one. In step 3 the test employee creates two use cases: one for step 4, one kept for steps 6 to 8.
- `https://ai-usage-tracker-gdp6.netlify.app/` is the production URL. Its visitor protection has been turned off and the site checked over HTTP. A private-window browser run of the 11 items is still to come.
- "Back in the employee account, the new status and comment are visible" uses the test employee's own kept use case.
- The full sample-only numbers table stays, labelled as valid only right after running the sample script with no other use cases, together with the before/after example.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- No new test file is expected. Review the existing tests and add a test only where a case below is missing:
- The manager filters by status, by department and by both, and clearing shows all use cases (`tests/manager-review.test.tsx`).
- After a manager saves a status and comment on an employee's use case, that employee can read them (`tests/database.test.ts`), and My use cases shows them (`tests/use-cases.test.tsx`).
- Re-running the sample data script restores a changed sample use case's status and clears its comment (`tests/sample-data.test.ts`).
