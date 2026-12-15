# Spec for dark-bento-design

branch: claude/feature/dark-bento-design

## Summary

A visual refresh of the whole app in the style of the "Analytics Bento" component on 21st.dev (https://21st.dev/@romanvasnev/components/analytics-bento): a near-black page, rounded panels with thin light borders, large monospace numbers and bright accent colours (lime, purple, amber, orange).

This is styling only. No behaviour, text, route, query, form rule or accessibility name changes. Every existing test must pass unchanged.

## Functional Requirements

- Dark theme on every page: near-black background, light text, muted grey for secondary text. Native form controls (select, number input) are dark too.
- Header and footer: dark, with a thin border. The app name has a small lime accent. The current navigation item is a lime pill.
- Panels (use case items, review items, dashboard cards, the demo manager box): rounded corners, thin light border, slightly lighter than the page.
- Buttons: primary is lime with dark text; secondary is a dark button with a light border. Disabled states stay visibly different.
- Inputs: dark fields with a light border; the focus ring is lime on every focusable control.
- Status badges have one colour per status: Idea purple, Testing amber, In use lime, Rejected orange. The status text stays in the badge, so colour is never the only signal.
- Dashboard: card values are large and monospace; tables use monospace numbers and thin row lines. The layout keeps its current grid.
- Error messages are light red on dark; success messages are lime.
- Text keeps WCAG AA contrast (4.5:1 for normal text) against its background.

## Possible Edge Cases

- Long titles and author names still wrap inside panels.
- Narrow screens (phone width): the navigation wraps, panels stay readable.
- The browser's autofill styling on dark inputs stays readable.

## Acceptance Criteria

- Every page uses the dark theme; nothing is left on a white background.
- `npm test` passes with no test changes, and `npm run build` passes.
- The deploy preview passes a quick click-through of login, My use cases, Manager review and Dashboard.

## Open Questions

- New dependency or font? No: Tailwind classes and system fonts only.
- Light mode toggle? No, out of scope.

## Testing Guidelines

No new tests: this feature changes only styling, and the existing tests check behaviour and accessible names. Run the full suite unchanged to prove nothing else changed.
