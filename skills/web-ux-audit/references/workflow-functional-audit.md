# Workflow: Functional Audit with Playwright

## Preparation

- Confirm the target is a development/test environment.
- Identify a safe test account and disposable data if authentication or mutations are needed.
- Inspect existing tests and stable selectors.
- Keep a record of routes, journeys, and states already covered.

## Browser inspection

Use Playwright MCP to:
1. Navigate to each important route.
2. Inspect the accessibility tree/DOM and visible controls.
3. Exercise links, buttons, menus, tabs, dialogs, and forms.
4. Test valid and invalid form submissions.
5. Test search, filtering, sorting, pagination, and CRUD operations where relevant.
6. Check browser back/forward and refresh behaviour for important journeys.
7. Inspect loading, empty, success, validation, and error states.
8. Review relevant console errors and failed network requests.

## Verification

For each control, determine its intended purpose and verify the resulting state. A click, animation, or toast alone is not proof of success. For data operations, verify the persisted or returned state through the UI or supported test/API evidence.

Use accessible role/name and label locators where possible. Prefer stable test IDs when appropriate. Avoid brittle positional selectors.

## Record

For every issue, include route, journey, steps, expected result, actual result, severity, and evidence. Mark inaccessible or untested functionality clearly.

Never report an operation as successful when the result could not be verified.
