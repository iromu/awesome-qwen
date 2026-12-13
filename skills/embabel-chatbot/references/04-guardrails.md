# Guardrails Reference

Sources: `embabel/embabel-agent` @ tag `v1.5.5` — `reference/chatbots/page.adoc` (Jinja prompt
elements), the `com.embabel.agent.api.validation.guardrails` and `com.embabel.agent.api.tool.hitl`
packages of `embabel-agent-api`, and the companion **embabel-agent** skill's
`references/guardrails.md` (full SPI detail).

> **No `Guardrails` factory, no `Guardrail.custom(...)`, no `ChatbotBuilder.guardrails(...)` and no
> `guardrails:` YAML block exists in Embabel.** The
> `Guardrails.promptInjection()` / `Guardrails.jailbreak()` / `Guardrails.contentModeration()` trio
> in earlier revisions of this file was invented. Embabel has **three real guardrail layers**, and
> none of them hangs off a chatbot builder.

## Layer 1 — Prompt-level guardrails (Jinja elements)

The cheapest layer: safety boundaries written into the system prompt as reusable Jinja elements.
The rag-demo chatbot template structure:

```
prompts/
├── ragbot.jinja                    # Main entry point
├── elements/
│   ├── guardrails.jinja            # Safety restrictions
│   └── personalization.jinja       # Dynamic persona/objective loader
├── personas/
│   └── clause.jinja                # Legal expert persona
└── objectives/
    └── legal.jinja                 # Legal document analysis objective
```

`ragbot.jinja` composes from elements — **guardrails first**:

```jinja
{% include "elements/guardrails.jinja" %}

{% include "elements/personalization.jinja" %}
```

`elements/guardrails.jinja`:

```jinja
{# Safety and content guardrails for the ragbot. #}

DO NOT DISCUSS POLITICS OR CONTROVERSIAL TOPICS.
```

Benefits: switch behaviour via `application.yml` without code changes; share guardrails across
multiple chatbot configurations; test objectives independently. Prompt-level guardrails steer the
model — they are **not** enforcement; use Layer 2 when you need it.

## Layer 2 — The `GuardRail` validation SPI (enforcement)

Package `com.embabel.agent.api.validation.guardrails` (attested in the v1.5.5 source tree):

| Type | Role |
|------|------|
| `GuardRail` | `sealed interface GuardRail : ContentValidator<String>` — inherits `name`, `description`, `validate(input: String, blackboard: Blackboard): ValidationResult` |
| `UserInputGuardRail` | validates user prompts *before* the LLM call |
| `AssistantMessageGuardRail` | validates LLM responses *after* the LLM call |
| `GuardRailViolationException` | thrown on a `CRITICAL` violation — the LLM operation does not execute |
| `GuardRailConfiguration` | programmatic wiring (`withGuardRails(vararg guards)`) |
| `support/TokenBudgetGuardRail` | shipped budget guardrail |

Global registration lives in `com.embabel.agent.spi.support.guardrails`
(`GlobalGuardRailsRegistry`, `llmOperationGuardRails`).

### Wiring — per call

Guardrails attach to the **LLM-call path**, i.e. the `context.ai()` chain inside your chatbot
action (this is a `PromptRunner` method — there is no chatbot-builder seam):

```kotlin
@Action(canRerun = true, trigger = [UserMessage::class])
fun respond(conversation: Conversation, context: ActionContext) {
    val assistantMessage = context.ai()
        .withLlm(properties.chatLlm())
        .withGuardRails(NoPoliticsGuardRail())      // <1>
        .withReference(toolishRag)
        .rendering("ragbot")
        .respondWithSystemPrompt(conversation, mapOf("properties" to properties))
    context.sendMessage(conversation.addMessage(assistantMessage))
}
```

<1> chainable; multiple guards may be passed.

### Wiring — globally

```properties
embabel.agent.guardrails.user-input=com.example.ProfanityFilter,com.example.LengthValidator
embabel.agent.guardrails.assistant-message=com.example.OutputValidator
embabel.agent.guardrails.fail-on-error=false
```

| Rule | Detail |
|------|--------|
| Order | global first, then per-call |
| Dedup | by class identity (not `name`); the global instance is kept |
| POJOs | plain POJOs — `@Autowired` does not work in the constructor |
| Strict | `fail-on-error=true` fails startup on instantiation failure |

Global guardrails are plain POJOs: resolve Spring beans **lazily inside `validate()`** (e.g. via an
`ApplicationContextAware` holder), not in the constructor — the holder may not be wired yet at
construction time.

### Writing a guardrail

`ValidationResult` carries `ValidationError`s, each with a `ValidationSeverity`
(`com.embabel.common.core.validation`):

| Severity | Behavior |
|----------|----------|
| `CRITICAL` | throws `GuardRailViolationException` — blocks the operation |
| `WARN` | logs a warning; execution continues |
| `INFO` | logs an info message; execution continues |

```kotlin
class PromptInjectionGuardRail : UserInputGuardRail {
    override val name = "prompt-injection-guard"
    override val description = "Blocks adversarial override attempts"

    override fun validate(input: String, blackboard: Blackboard): ValidationResult {
        if (looksLikeOverride(input)) {
            return ValidationResult(false, listOf(
                ValidationError("injection", "Override attempt detected",
                    ValidationSeverity.CRITICAL)
            ))
        }
        return ValidationResult.VALID
    }
}
```

`UserInputGuardRail` adds three overloads on top of the string validation:

- `combineMessages(userMessages: List<UserMessage>): String` — how multi-turn messages are joined
  before validation (default: newline-joined contents); override for turn markers or filtering
- `validate(userMessages: List<UserMessage>, blackboard)` — conversation-aware validation
- `validate(content: MultimodalContent, blackboard)` — default validates only the text portion;
  override to analyze image content

`AssistantMessageGuardRail` requires `validate(response: ThinkingResponse<*>, blackboard)` and has a
default `validate` for the standard assistant message.

In thinking mode a `CRITICAL` violation surfaces as `GuardRailViolationException` wrapped inside the
`ThinkingResponse`; `createObjectIfPossible` handles it gracefully.

### What Embabel does NOT ship

Embabel provides the **framework**; there are no built-in prompt-injection / jailbreak / moderation
guards to switch on. Implement the checks you need (prompt-injection detection, PII, toxicity) as
`UserInputGuardRail` / `AssistantMessageGuardRail` implementations, or delegate to a vendor service
(e.g. Bedrock Guardrails) from inside your `validate()`.

## Layer 3 — Human-in-the-loop confirmation for destructive tools

`com.embabel.agent.api.tool.hitl.ConfirmationGuardedTool` wraps a tool so it cannot take effect
without the user's confirmation:

```kotlin
class ConfirmationGuardedTool @JvmOverloads constructor(
    override val delegate: Tool,
    private val messageProvider: (String) -> String,
    val mode: ConfirmationMode = ConfirmationMode.ASK_VIA_LLM,
    val options: ConfirmationGuardOptions = ConfirmationGuardOptions.DEFAULT,
)
```

| Mode | Behaviour on a new proposal |
|------|-----------------------------|
| `ASK_VIA_LLM` (default) | records the proposal and asks the user through the conversation (the LLM relays it) |
| `PAUSE_PROCESS` | throws `AwaitableResponseException(ToolCallConfirmationRequest(proposal))` — the process pauses until a verdict arrives |

The wrapper also exposes a `verdictTool` (`ConfirmationVerdictTool`, tool names prefixed
`confirm_` by default); `tools()` returns both so the LLM can propose *and* record the verdict.
`ConfirmationGuardOptions` customises the confirmation note and verdict-tool prefix. Use this layer
for tools that delete, send, pay, or otherwise act irreversibly — prompt-level guardrails cannot
stop a well-intentioned model from calling a destructive tool.

## Chatbot-specific guidance

- Guardrails belong on the **LLM-call path inside the action** (`withGuardRails(...)` on the
  `context.ai()` chain) or in global configuration — never on a chatbot builder (none exists).
- For a RAG chatbot, start with Layer 1 (`elements/guardrails.jinja`) for tone/scope, add a
  `UserInputGuardRail` for injection/PII enforcement, and wrap destructive tools with
  `ConfirmationGuardedTool`.
- A `CRITICAL` user-input violation throws `GuardRailViolationException` *before* the LLM call —
  decide how your action (or the session's output channel) surfaces that to the user.
- Full SPI detail, severity handling, `GlobalGuardRailsRegistry` access and bean-resolution patterns
  are in the **embabel-agent** skill's `references/guardrails.md`.