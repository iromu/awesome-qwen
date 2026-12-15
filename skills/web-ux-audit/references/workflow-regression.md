# Workflow: Regression and Verification

For every logical group of changes:

1. Reload the affected route with `playwright-cli` (`goto`, `reload`).
2. Repeat the original reproduction steps.
3. Assert the expected resulting state.
4. Verify relevant adjacent journeys and shared components.
5. Inspect console errors and relevant network responses (`console`, `requests`).
6. Check loading, empty, validation, success, and error states where applicable.
7. Recheck responsive layout at relevant viewport sizes.
8. Capture updated screenshots (`screenshot --filename=...`) for significant visual changes.
9. Run relevant automated tests and project quality checks.
10. Record pass, fail, blocked, or not tested with evidence.

Use `playwright-cli` traces (`tracing-start` / `tracing-stop`) for difficult-to-reproduce failures.

Do not:
- Weaken assertions to make tests pass.
- Ignore flaky tests without investigating.
- Claim a fix is verified based only on code inspection.
- Claim full regression coverage when only a single route was tested.

If a test cannot run because of environment or backend limitations, state the exact limitation.
