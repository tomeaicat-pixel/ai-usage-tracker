---
name: new-dashboard-card
description: Add one number or table to the manager dashboard (/dashboard) following this project's card convention. Use when asked to add, change or remove a dashboard number.
---

# Add a dashboard card

The manager dashboard (`src/pages/DashboardPage.tsx`) shows each number or table in its own card. A new number is a new card. Do not change the existing cards to make room for it. The rules for the existing numbers are in `_specs/manager-dashboard.md`.

## 1. Decide what it counts

Before writing code, write down in one sentence:

- which use cases it counts: only `In use` (all hours numbers), or every status
- whether it groups by the department on the use case (always, never the author's profile)
- whether every value of a list is shown, including zeros (statuses, departments and AI tools always are), and how rows are sorted, with a tie-breaker

If any of these is unclear, ask the user. Numbers must stay consistent: for example, department hours add up to the total hours.

## 2. Compute it from the loaded data

- The dashboard loads all use cases once, page by page past Supabase's row limit, with only the columns the numbers need, plus the departments. Compute the new number in `src/lib/dashboard.ts` as a pure function of that data. Do not add a separate query per card.
- If it needs a column that is not loaded yet, add it to the dashboard's select list. Do not add a database view, function or migration without asking.
- Take statuses and AI tools, their order and their types from `STATUSES` and `AI_TOOLS` in `src/lib/useCases.ts`. Never spell them again. Sort departments by `name`, never by id.
- Do not cache between visits. Opening the page must show the latest data.

## 3. Show it in a card

- Use the shared `DashboardCard` from `src/components/DashboardCard.tsx`: a title, a label line that says exactly what is counted (for example "Use cases with status In use, by the use case's department"), then the value or a table. Inside it, use `CardValue` for a single number, `CardTable` for a table (first column text, the others numbers) and `CardNote` for a short note.
- The label line is required. A reader must know from the page alone what the number includes.
- Tables use real `<table>` markup with column headers. No charts, and no new dependency.
- Format hours with the shared hours formatter in `src/lib/dashboard.ts`: up to two decimals, no trailing zeros (1.25, 3, 0.3). Counts are whole numbers.
- Reuse the styles in `src/lib/styles.ts`.

## 4. Loading, empty and error states

The page handles these once for all cards with `useLoad`, `Loading` and `LoadError`. A card never shows zeros while loading or after a failed load. If the card can be empty on its own (for example nothing `In use` yet, or no departments), it shows a short note instead of an empty table.

## 5. Tests

Add tests to `tests/dashboard.test.tsx`, using `renderAt` from `tests/helpers/app.tsx` and the simulated client from `tests/helpers/supabase.ts`:

- the value with mixed statuses, departments and tools, including what must not be counted
- zeros and ties, when the card lists values
- decimal hours, when it shows hours
- the label line is present

Then run `npm test` and `npm run build`. Update `_specs/manager-dashboard.md` or the feature's spec with the new number.
