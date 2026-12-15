# Workflow: Reconnaissance and Journey Discovery

This phase is read-only. Do not modify application source code.

## Steps

1. Inspect project instructions and identify how the application is started and tested.
2. Identify framework, routing, layout, component system, styles, API clients, authentication, and tests.
3. Start or connect to the development application using the documented project process.
4. Use `playwright-cli` (`open`, `goto`, `snapshot`, `tab-list`) to inspect all accessible navigation entry points and routes.
5. Record important screens, roles, entities, actions, and dependencies.
6. Derive primary and secondary user journeys from the application and available product evidence.
7. For each journey, map entry, steps, expected state transitions, completion, cancellation, and recovery.
8. Identify inaccessible routes and unknown requirements explicitly.
9. Produce a route inventory and journey matrix before remediation.

## Guardrails

- Do not infer a route exists from a component filename alone.
- Do not infer backend support from a button label.
- Do not create, delete, or alter real user data during discovery.
- Do not bypass authentication or permissions.
- Ask for clarification only when a product decision is genuinely required to proceed safely.
