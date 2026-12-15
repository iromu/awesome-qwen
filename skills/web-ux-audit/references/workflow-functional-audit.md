# Workflow: Functional Audit with playwright-cli

## Preparation

- Confirm the target is a development/test environment.
- Identify a safe test account and disposable data if authentication or mutations are needed.
- Inspect existing tests and stable selectors.
- Keep a record of routes, journeys, and states already covered.

## Browser inspection

Drive the audit with `playwright-cli`:
1. Open the app and navigate to each important route (`open`, `goto`).
2. Take a `snapshot` and inspect the accessibility tree and visible controls; use `find` to search large snapshots instead of re-reading them.
3. Exercise links, buttons, menus, tabs, dialogs, and forms with `click`, `fill`, `type`, `press`, `select`, and `check` using snapshot refs.
4. Test valid and invalid form submissions (`fill` then `click`, or `fill --submit`; handle dialogs with `dialog-accept`/`dialog-dismiss`).
5. Test search, filtering, sorting, pagination, and CRUD operations where relevant.
6. Check browser back/forward and refresh behaviour for important journeys (`go-back`, `go-forward`, `reload`).
7. Inspect loading, empty, success, validation, and error states.
8. Review relevant console errors (`console`) and failed network requests (`requests`, `request <id>`).
9. Capture evidence as you go: `screenshot --filename=<route>-<state>.png` and `snapshot --filename=<route>-<state>.yaml` for state diffs.

## Verification

For each control, determine its intended purpose and verify the resulting state. A click, animation, or toast alone is not proof of success. For data operations, verify the persisted or returned state through the UI or supported test/API evidence.

Target elements with snapshot refs (`click e15`) or accessible role/name locators (`click "getByRole('button', { name: 'Submit' })"`); prefer stable test IDs (`getByTestId`) where available. Avoid brittle positional selectors.

## Record

For every issue, include route, journey, steps, expected result, actual result, severity, and evidence. Mark inaccessible or untested functionality clearly.

Never report an operation as successful when the result could not be verified.
