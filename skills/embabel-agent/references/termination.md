# Termination

Embabel provides three mechanisms to terminate agents and actions early: graceful signals, immediate exceptions, and process-level policies.

## Graceful Termination

Graceful termination signals the agent to **finish the current operation**, then stop at the next checkpoint. Use when side effects must complete before shutdown.

### Agent-level: `terminateAgent(reason)`

Stops the entire agent process after the current tool call completes.

```java
@LlmTool(description = "Save all pending work and shutdown")
public String saveAndShutdown(ProcessContext ctx) {
    repository.saveAll(pendingRecords);  // side effect completes
    ctx.terminateAgent("All work saved, shutting down");
    return "Saved " + pendingRecords.size() + " records";  // tool finishes normally
}
```

### Action-level: `terminateAction(reason)`

Stops only the current action; the agent continues with the next planned action. The action must be defined with `canRerun = true` for graceful action termination to allow retry.

```java
import static com.embabel.agent.api.termination.Termination.terminateAction;

@Action
public String firstAction(UserInput input, ActionContext context) {
    context.set("firstActionRan", true);

    // Graceful action termination via static import
    terminateAction(context.getProcessContext(), "Save complete, no more work needed");

    return "first-" + input.getContent();
}
```

> **NOTE:** Graceful action termination only works for LLM-based actions that use a tool loop. For simple transformation actions, use `TerminateActionException` instead.

## Immediate Termination

Immediate termination stops execution **right now** by throwing an exception. No further tool calls, actions, or code after the throw point execute. Use for critical errors where no recovery is possible.

### Agent-level: `TerminateAgentException`

```java
@LlmTool(description = "Validate critical prerequisites")
public String validatePrerequisites() {
    if (!authService.hasRequiredPermissions()) {
        throw new TerminateAgentException("Missing required permissions");
        // nothing after this runs
    }
    return "Prerequisites validated";
}
```

### Action-level: `TerminateActionException`

```java
@LlmTool(description = "Check service health")
public String checkHealth() {
    if (!mcpClient.isConnected("required_service")) {
        throw new TerminateActionException("Service unavailable");
        // nothing after this runs
    }
    return "Healthy";
}
```

### Catching Both Types

Both exception types extend `TerminationException`, allowing unified handling:

```java
try {
    tool.execute();
} catch (TerminationException e) {
    logger.info("Terminated: " + e.getReason());
    // Handle both agent and action termination
}
```

## Early Termination Policy

`EarlyTerminationPolicy` is a process-level control option in `ProcessOptions` that terminates the entire agent process as a last resort. It can be configured based on:

- **Absolute number of actions** — stop after N actions
- **Maximum budget** — stop after a dollar/spend cap is reached

```java
var processOptions = ProcessOptions.builder()
    .control(new EarlyTerminationPolicy(
        /* maxActions */ 100,
        /* maxBudget */ new Money(10.00, CurrencyUnit.USD)
    ))
    .build();
```

Use `EarlyTerminationPolicy` standalone or alongside the Budget Guardrail as a safety net. See `cost-tracking.md` for the `Budget Guardrail` complement.

## Models Without a Price (v1.5.6)

The cost budget counts a call to a model without a pricing model as $0, so it cannot tell how much
that call cost. What happens next depends on whether you set the cost limit:

- **Default budget** (`Budget()`, $2): each unpriced LLM or embedding model is logged as a warning
  at most once per model per process in a live run (a process restored from a snapshot may warn once
  more); the cost summary and the `process_cost` / `process_budget` tools say the cost is
  **incomplete**; the run continues. Known spend still counts against the $2, and a stop for
  exceeding it says the cost is incomplete.
- **A cost limit you set** (`Budget(cost = ...)`, `withCost`, `copy(cost = ...)`, or
  `EarlyTerminationPolicy.hardBudgetLimit`): the process **terminates early** at the next budget
  check, including for calls made by child processes. Its status becomes `TERMINATED`, and its
  `failureInfo` is an error whose reason names the model, e.g.
  `Cannot enforce monetary budget: no price for gpt-6-luna`. This holds for any finite value,
  including an explicit $2.
- `Budget(cost = Double.POSITIVE_INFINITY)` turns the cost check off, including the unpriced-model
  stop; the action and token limits still apply.

Budget checks run between steps, so the first call to an unpriced model — and any further calls in
the same step — can already incur charges before the process stops. To keep a run going under a
limit you set, give the model a real price (e.g. `PricingModel.usdPer1MTokens(input, output)` or a
provider's `pricing-model` metadata), or set `PricingModel.ALL_YOU_CAN_EAT` for a model that costs
you nothing.

Snapshot semantics:

- `copy(budget = ...)` and `withBudget` apply the new budget's limits; a process control you set
  yourself is kept.
- A saved process snapshot records the budget as configured, whether its cost limit was set, which
  models were called without a price (including by child processes still in memory when it was
  saved), and which of them were already logged — so a resumed run with a cap you set still stops.
- Snapshots do **not** save early-termination policies, so a `hardBudgetLimit` added through the
  process control does not survive a restore; set the cost on the `Budget` instead.
- Snapshots also do not save the cost of earlier calls, so a process rebuilt from a snapshot counts
  only spend made after the restore; a process still in memory (such as a live child) keeps its
  spend. A snapshot saved by Embabel 1.5 or earlier has no such record and restores with the
  default behaviour, so a run whose $1 limit you set before upgrading only warns about unpriced
  models until you set the limit again.

When an Anthropic stream reports cache writes but not their lifetime and the model has a price, the
cost is an **estimate**: the summary labels it, `LlmInvocation.costEstimated` is true, and the
budget uses the higher of the two write prices. If the model has no price, the call is incomplete,
not estimated.

## Decision Matrix

| Scope | Mechanism | Method/Exception | When to Use |
|-------|-----------|------------------|-------------|
| **Agent** | Graceful | `ctx.terminateAgent(reason)` | "Finish current work, then stop" — side effects must complete |
| **Agent** | Immediate | `throw TerminateAgentException(reason)` | "Stop now" — critical error, no recovery |
| **Action** | Graceful | `terminateAction(ctx, reason)` | "Finish current tool, then stop action" — allow next action |
| **Action** | Immediate | `throw TerminateActionException(reason)` | "Stop now" — try a different approach |
| **Process** | Policy | `EarlyTerminationPolicy` | Hard cap on actions or budget — last-resort safeguard |
---

*Source: Embabel Agent v1.5.6 documentation*
