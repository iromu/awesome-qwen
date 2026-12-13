# Cost Tracking

Embabel emits an event for every LLM and embedding call your agent makes. Subscribe to those events to track real-time cost, model usage, and per-agent spend — then use that data to enforce budget guardrails that block the *next* call.

## Cost Tracking Overview

Two event types are available:

- **`LlmInvocationEvent`** — emitted once per LLM call.
- **`EmbeddingInvocationEvent`** — emitted once per embedding call.

Each event exposes:

| Field | Description |
|---|---|
| `invocation.llmMetadata` (or `embeddingMetadata`) | Model name and provider |
| `invocation.usage` | Token counts |
| `invocation.cost()` | Computed cost for that call |
| `interactionId` | Identifier of the originating interaction |
| `agentProcess` | The agent process that triggered the call (`agentProcess.id` to group, `agentProcess.agent.name` to label) |

## Thinking and Cache Tokens (v1.5.5)

- Thinking counts as output. `Usage.completionTokens` includes it, and
  `Usage.billableUsage.thinkingTokens` reports it on its own when the provider reports it.
- Gemini reports thinking apart from the completion, so Embabel adds it to the completion. OpenAI
  and Anthropic already count it inside.
- Most bundled Google GenAI models carry Google's cache price, so a cache hit costs less. A model
  without one prices cache reads at the input price.
- Gemini's OpenAI-compatible endpoint does not report cache reads, so Embabel prices the whole
  prompt at the input price. The cost it shows can be slightly higher than Google's bill.

For Anthropic cache reads/writes counted in usage, cost and budgets, see the cache accounting
section in `llm-integration.md`.

## Listening for LlmInvocationEvent

Implement `AgenticEventListener` and react to the events you care about. The listener is registered like any other Embabel event listener.

```java
import java.util.concurrent.ConcurrentHashMap;
import it.unimi.dsi.fastutil.doubles.DoubleAdder;

public class OrganizationCostTracker implements AgenticEventListener {

    private final ConcurrentHashMap<String, DoubleAdder> costPerAgent = new ConcurrentHashMap<>();

    @Override
    public void onProcessEvent(AgentProcessEvent event) {
        if (event instanceof LlmInvocationEvent llm) {
            costPerAgent
                .computeIfAbsent(llm.getAgentProcess().getAgent().getName(), k -> new DoubleAdder())
                .add(llm.getInvocation().cost());
        }
    }
}
```

**Best practices:**

- Use a thread-safe data structure (e.g. `ConcurrentHashMap` + `DoubleAdder`). Multiple agent processes may emit events concurrently.
- The same pattern works for `EmbeddingInvocationEvent`.
- Group by `agentProcess.id` for fine-grained accounting, or `agentProcess.agent.name` for a high-level label.

## Budget Management

Cost events fire **after** the call completes, so they cannot stop the call that just ran. What they can do is stop the *next* one.

The pattern combines two pieces:

1. **A listener that counts.** Subscribe to `LlmInvocationEvent` and accumulate cost or tokens against the key you care about — agent process id, tenant, or end user.
2. **A guardrail that blocks.** A `UserInputGuardRail` reads the counter before the next LLM call. If the budget is exceeded, the guardrail returns a `CRITICAL` validation error and the call never happens.

```
                    LLM call ───► LlmInvocationEvent ─┐
                                                       ▼
                                         counter (per agent / tenant / user)
                                                       │
  next call ──► UserInputGuardRail reads counter ──────┘
                               │
                      over budget? ──► CRITICAL ──► call blocked
```

### Budget Guardrail Example

```java
import it.unimi.dsi.fastutil.doubles.DoubleAdder;
import java.util.List;

public class BudgetGuardrail implements UserInputGuardRail {

    private final DoubleAdder totalSpend = new DoubleAdder();
    private final double budgetLimit;

    public BudgetGuardrail(double budgetLimit) {
        this.budgetLimit = budgetLimit;
    }

    // Called by the cost-tracking listener after each LLM call
    public void recordCost(double cost) {
        totalSpend.add(cost);
    }

    @Override
    public String getName() { return "BudgetGuardrail"; }

    @Override
    public String getDescription() {
        return "Blocks LLM calls once the accumulated spend reaches the budget";
    }

    @Override
    public ValidationResult validate(String input, Blackboard blackboard) {
        if (totalSpend.sum() >= budgetLimit) {
            return new ValidationResult(true, List.of(
                new ValidationError("budget-exceeded",
                    "Budget exceeded: $" + String.format("%.2f", totalSpend.sum())
                    + " / $" + String.format("%.2f", budgetLimit),
                    ValidationSeverity.CRITICAL)));
        }
        return ValidationResult.VALID;
    }
}
```

Wire the listener and guardrail into the same agent process. The listener accumulates cost; the guardrail reads it and blocks when over budget. Register the guardrail as a `UserInputGuardRail` (see Guardrails reference).

> **NOTE:** For a hard cap on the agent process itself (e.g. "stop this run after $1 of total spend"), see `EarlyTerminationPolicy`. Use it standalone or alongside the Budget Guardrail as a safety net.
---

*Source: Embabel Agent v1.5.5 documentation*
