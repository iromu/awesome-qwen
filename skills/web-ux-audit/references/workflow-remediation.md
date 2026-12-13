# Workflow: UX and Functional Remediation

## Before editing

- Review the confirmed finding and its evidence.
- Inspect the relevant component, route, state management, styles, and API contract.
- Identify related screens and shared components that may be affected.
- Confirm the intended behaviour; raise a product question if it is ambiguous.

## Implementation order

1. P0 critical failures.
2. P1 blocked primary journeys and broken important operations.
3. Missing navigation, state transitions, and feedback.
4. Form validation and error recovery.
5. Evidence-based visual hierarchy and composition improvements.
6. Accessibility and responsive defects.
7. Minor consistency and polish.

## Implementation principles

- Follow the established architecture and coding conventions.
- Reuse design tokens and shared components.
- Keep changes focused and avoid unnecessary dependencies.
- Preserve business rules and API contracts.
- Do not use fake data or fake success messages to mask missing functionality.
- Do not remove features to make a screen appear simpler.
- Do not silently change destructive or irreversible behaviour.
- Add or update tests when appropriate.

## After editing

Run the relevant formatter, type checker, lint, unit tests, and application tests according to project conventions. Then follow the regression workflow.

If a defect depends on missing backend support, permissions, or an unclear product decision, document the blocker rather than fabricating a frontend-only fix.
