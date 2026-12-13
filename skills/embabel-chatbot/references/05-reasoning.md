# Reasoning (Thinking) Reference

Sources: `embabel/embabel-agent` @ tag `v1.5.5` — `com.embabel.common.ai.model.LlmOptions` /
`ReasoningEffort` (`embabel-agent-common/embabel-agent-ai`), and the companion **embabel-agent**
skill's `references/thinking.md` (full thinking-mode detail: `ThinkingResponse`, tag control,
native adaptive thinking, provider notes).

> **No `ChatOptions.thinking(boolean)`, no `ChatOptions.thinkingBudget(int)` and no
> `ChatbotBuilder.thinking(...)` exists in Embabel.** Those LangChain4j-style knobs in earlier
> revisions of this file were invented. Reasoning is configured through `LlmOptions` (the model
> options object you hand to `.withLlm(...)`), not through any chat options type.

## Reasoning Effort — the provider-neutral setting

`LlmOptions.withReasoningEffort(ReasoningEffort)` sets how hard a reasoning model thinks, with **one
setting for every provider**. The enum (`com.embabel.common.ai.model.ReasoningEffort`):

```kotlin
enum class ReasoningEffort {
    NONE, LOW, MEDIUM, HIGH, XHIGH, MAX;
    val value: String get() = name.lowercase()   // as providers name it on the wire
}
```

```kotlin
// In a chatbot action — the LLM you already pass to .withLlm(...)
val assistantMessage = context.ai()
    .withLlm(LlmOptions.withModel("claude-sonnet-5-5")
        .withReasoningEffort(ReasoningEffort.LOW))
    .withReference(toolishRag)
    .rendering("ragbot")
    .respondWithSystemPrompt(conversation, bindings)
```

### Per-role configuration

Set effort for a role once in configuration instead of per call:

```properties
embabel.models.roles.best.anthropic.reasoning-effort=low
```

Precedence rules:

- A caller that chooses its own thinking (`withoutThinking()` or a token budget) does **not**
  inherit the role's effort; a caller's own effort always applies.
- Extraction-only thinking (`Thinking.withExtraction()`, `PromptRunner.thinking()`) chooses neither,
  so it inherits the role's effort.
- Every `LlmOptions` JSON now includes `"reasoningEffort":null` — readers that reject unknown JSON
  properties need v1.5.5 before reading it.

### Per-provider mapping (v1.5.5)

| Provider | What is sent |
|----------|--------------|
| OpenAI | `reasoning.effort` on the Responses API; on Chat Completions `reasoning_effort` only to OpenAI's own endpoint and opt-in compatible providers. A model rejects a level it does not offer. `withOpenAiReasoningEffort` takes precedence when both are set |
| Anthropic | `LOW`–`MAX` as `output_config.effort`; thinking stays at the model default unless the caller set thinking. Effort takes precedence over what a `Thinking.withTokenBudget` budget maps to. `NONE` disables thinking only where the model catalog declares `thinking.can_be_disabled: true`; otherwise `UnsupportedOperationException` |
| Google GenAI | `LOW`, `MEDIUM`, `HIGH` as the Gemini `thinkingLevel` of the same name; a token budget and a level are never both sent. `NONE`, `XHIGH`, `MAX` throw `UnsupportedOperationException` (Spring AI sends levels only up to `HIGH`; Gemini has no "off" level). Gemini 2.5 models are not supported (budget-only, retired 2026-12-01) |
| Others | ignored |

## Thinking mode — extracting / using reasoning

For validating *why* the model answered (beyond effort levels), the thinking API extracts reasoning
blocks alongside results. Chatbot-relevant entry points (all detailed in the embabel-agent skill's
`references/thinking.md`):

| Call | Effect |
|------|--------|
| `LlmOptions.withThinking(Thinking.withTokenBudget(n))` | native adaptive thinking on Anthropic models (v1.5.4+); budget maps to an effort level on adaptive models |
| `Thinking.withIncludedTags("analysis")` / `withExcludedTags(...)` | control which XML-tagged reasoning blocks the model produces/returns |
| `Thinking.withExtraction()` | extract reasoning without enabling it |
| `withoutThinking()` | turn thinking off (model-dependent — see provider table above) |
| `PromptRunner.thinking()` / `.thinking(Thinking...)` | thinking mode on the call; result is a `ThinkingResponse<T>` with `ThinkingBlock`s |

`ThinkingOrigin` (v1.5.4) distinguishes `PROMPT_EXTRACTED` reasoning from `NATIVE` provider-surfaced
reasoning.

### Chatbot caveats

- **Multi-turn:** re-sending a prior assistant turn that contained thinking blocks drops the
  thinking content and signatures; Anthropic's API requires them passed back intact. Avoid
  combining an active thinking budget with multi-turn `respond()` flows.
- **Adaptive models:** with an active thinking budget, choose native thinking **or**
  prompt-extracted tags — not both; mixing causes a `reasoning_extraction` refusal.
- **Streaming:** native thinking SSE events are not yet extracted from the streaming path; blocks
  are only available from blocking calls.
- Anthropic budget→effort mapping: `<1024` LOW, `<4096` MEDIUM, `<16384` HIGH, `<32768` XHIGH,
  `≥32768` MAX. At `HIGH` the model may skip thinking on tool-result turns in a multi-step tool
  loop — use at least `XHIGH` (16,384) when reasoning across all iterations matters.

## What to put in a chatbot

| Goal | Do this |
|------|---------|
| "Make the bot think harder" | `withReasoningEffort(ReasoningEffort.HIGH)` on the `LlmOptions`, or the role property `embabel.models.roles.<role>.<provider>.reasoning-effort=high` |
| "Turn reasoning off" | `withoutThinking()` — but check the model catalog first (see provider table); on some models thinking cannot be disabled |
| "Show/validate the reasoning" | thinking mode + `ThinkingResponse`/`ThinkingBlock` (embabel-agent skill) — then surface blocks through your action's output path |
| Budget control | `Thinking.withTokenBudget(n)`; on Anthropic adaptive models this is effort-mapped, not a hard cap |

There is no per-request "thinking budget" chat option and no hand-maintained model support matrix.
Failure behaviour is per provider, not silent-and-uniform: Google GenAI throws
`UnsupportedOperationException` for levels it cannot express (`NONE`, `XHIGH`, `MAX`); OpenAI and
Anthropic reject a level a model does not offer; other providers ignore the setting.