# User Journey Testing Reference

## Build journeys from the actual product

Inspect routes, navigation, screen labels, entities, API contracts, permissions, and existing documentation. Derive journeys from evidence rather than assuming a generic product model.

For each journey, document:
- User goal.
- Starting route/state.
- Preconditions and permissions.
- Ordered actions.
- Expected state after each action.
- Success outcome.
- Failure and recovery paths.
- Cancellation/back-navigation behaviour.
- Evidence and test status.

## Common journey patterns to consider

Use only those relevant to the application.

### Create
List or entry point → create form → validation → submit → success feedback → resulting detail/list state.

### Read
List/search → select record → detail view → related actions.

### Update
Detail/edit entry → edit form → validation → save → updated state.

### Delete
Record/action menu → confirmation → delete → updated list/state. Use disposable test data only.

### Search and discovery
Search/filter → results → no-results state → clear/refine query → open result.

### Authentication and permissions
Unauthenticated entry → sign in → intended destination; restricted action → understandable permission response. Never bypass access controls.

### Long-running operation
Start operation → progress/loading → completion or failure → retry/recovery where supported.

## Journey completeness questions

- Can the user discover the entry point?
- Is the next step obvious at every stage?
- Does the UI preserve entered data when appropriate?
- Is validation understandable?
- Does the operation really persist?
- Is the result reflected in the UI?
- Can the user recover from failure?
- Is there a safe cancellation path?
- Does browser refresh/back navigation behave sensibly?
- Are permissions and unavailable states communicated?

## Coverage

Prioritise journeys by user importance and business criticality. Report untested roles, routes, states, or dependencies explicitly. Do not equate visiting a route with testing its workflow.
