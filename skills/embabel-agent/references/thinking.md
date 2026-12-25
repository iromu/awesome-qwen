# Thinking (Reasoning) Reference

Extract LLM reasoning/thinking blocks alongside structured results. See SKILL.md for the core workflow.

## Motivation

Sometimes you need to validate an LLM's reasoning process in addition to obtaining a structured result. Thinking blocks help you:

- Verify the LLM adhered to constraints (e.g., dates within requested months, destinations in specified countries)
- Understand why the LLM made certain choices
- Diagnose what went wrong when the LLM cannot produce a valid object

## Core Types

| Type | Description |
|------|-------------|
| `ThinkingBlock` | Carries reasoning details: tag type, tag value, reasoning text, and origin |
| `ThinkingTagType` | Enum: `TAG` (XML-style `think`), `PREFIX` (line prefix `//THINKING:`), `NO_PREFIX` (untagged text before JSON) |
| `ThinkingOrigin` | Enum (v1.5.4): how a block was produced — `PROMPT_EXTRACTED` (Embabel parsed reasoning text from the model's prompt response) or `NATIVE` (the provider surfaced reasoning via its API, e.g. Anthropic adaptive thinking blocks) |
| `ThinkingResponse<T>` | Wrapper holding the result object and a list of `ThinkingBlock` instances |
| `ThinkingException` | Preserves thinking blocks when object instantiation fails |

## Using Thinking Mode

Call `.thinking()` on the `PromptRunner` before creating an object. This enables thinking extraction for any LLM that supports reasoning modes (e.g., Claude).

```java
PromptRunner runner = ai.withDefaultLlm()
    .withToolObject(Tooling.class);

String prompt = """
    What is the hottest month in Florida and its average high temperature?
    Please provide a detailed analysis of your reasoning.
    """;

ThinkingResponse<MonthItem> response = runner
    .thinking()
    .createObject(prompt, MonthItem.class);
```

### Graceful Failure Handling

Use `createObjectIfPossible` when the LLM might not be able to produce a valid result — the thinking blocks explain what went wrong:

```java
ThinkingResponse<MonthItem> response = runner
    .thinking()
    .createObjectIfPossible(prompt, MonthItem.class);

MonthItem result = response.getResult();
if (result != null) {
    // Process the result normally
} else {
    // Object creation failed — examine the reasoning to understand why
    for (ThinkingBlock block : response.getThinkingBlocks()) {
        logger.info("LLM reasoning: {}", block.getContent());
    }
}
```

## Extracting Thinking Output

Access thinking blocks from the `ThinkingResponse` wrapper. Each block carries its tag type, tag value, and content:

```java
List<ThinkingBlock> thinkingBlocks = response.getThinkingBlocks();

for (ThinkingBlock block : thinkingBlocks) {
    System.out.println("Type: " + block.getTagType());   // TAG, PREFIX, or NO_PREFIX
    System.out.println("Tag: " + block.getTagValue());   // e.g., "think", "analysis"
    System.out.println("Content: " + block.getContent());
}
```

## Thinking Tag Control

Without changing your prompt, control which XML-tagged reasoning blocks the model produces and returns:

- `includedTags` — keep only blocks wrapped in the named tags; the model is automatically instructed (via a system prompt hint) to use those tags for its reasoning
- `excludedTags` — drop blocks with specific tag names while keeping all others

Only named TAG blocks are affected. Untagged reasoning (PREFIX and NO_PREFIX style blocks) always passes through.

```java
// Only return the "analysis" reasoning block; model is guided to use that tag
ThinkingResponse<MonthItem> response = runner
        .thinking(Thinking.withIncludedTags("analysis"))
        .createObject(prompt, MonthItem.class);

// Drop "scratchpad" blocks, keep all others
ThinkingResponse<MonthItem> response2 = runner
        .thinking(Thinking.withExcludedTags("scratchpad"))
        .createObject(prompt, MonthItem.class);
```

```kotlin
val response = runner
        .thinking(Thinking.withIncludedTags("analysis"))
        .createObject(prompt, MonthItem::class.java)
```

## Native Thinking (Anthropic Adaptive Models, v1.5.4)

Claude 5.x models (`claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`, `claude-fable-5-1`)
and Claude ≥4.7 models (`claude-opus-4-8`) use Anthropic's adaptive thinking API. The model decides
internally when and how much to think; the reasoning is returned as a summarized block alongside the
answer, marked `ThinkingOrigin.NATIVE`.

Claude 5.1 and later think natively **even when no budget is set**, because Anthropic's adaptive
default applies — Embabel sends no thinking field when no budget is set. To request native thinking
with a budget you choose, pass it via `Thinking.withTokenBudget(n)`:

```java
PromptRunner runner = ai.withLlm(
        LlmOptions.withModel("claude-sonnet-5-5")
                  .withThinking(Thinking.withTokenBudget(16000)));

ThinkingResponse<MonthItem> response = runner
        .thinking()
        .createObject(prompt, MonthItem.class);

response.getThinkingBlocks().stream()
        .filter(b -> b.getOrigin() == ThinkingOrigin.NATIVE)
        .forEach(b -> logger.info("Native reasoning: {}", b.getContent()));
```

> The returned reasoning is a **summarized** representation produced by a secondary model pass. The
> full chain of thought is encrypted in an opaque signature field and is not accessible to callers.

> **Warning:** On adaptive models (Claude ≥4.7) choose **one** of native thinking **or**
> prompt-extracted reasoning — not both. Including XML reasoning tags in your prompt while the model
> thinks natively causes Anthropic's API to return a `reasoning_extraction` refusal (ToS enforcement).
> Claude 4.7 to 5.0 think natively when a thinking budget is active, so prompt-extracted tags work
> there only without a budget. On Claude 5.1 and later, Embabel sends no thinking field when no
> budget is set, so Anthropic's adaptive default applies and the model thinks natively even without a
> budget: use native thinking with no tags in your prompt. Embabel can add such tag instructions
> itself — see the known limitations under Provider Notes.

Which combinations Anthropic refuses with `reasoning_extraction` (v1.5.6 table; assumes default model
options — no reasoning effort, no thinking opt-out; a budget is set when you pass
`Thinking.withTokenBudget(n)` with a positive `n`; the tags column covers reasoning tags in your own
prompt and the hint that `Thinking.withIncludedTags(...)` adds to `.thinking()` calls):

| Model | Thinking budget | Reasoning tags in your prompt or `Thinking.withIncludedTags(...)` | Streaming structured output, no tags in your prompt |
|-------|-----------------|-------------------------------------------------------------------|----------------------------------------------------|
| Claude ≤4.6 | any | Works | Works |
| Claude 4.7 to 5.0 | none | Works | Works |
| Claude 4.7 to 5.0 | set | Refused: drop the budget; or take the tags out of your prompt, and for the `withIncludedTags` hint call `withInjectSystemPrompt(false)` | Refused: stream without a budget, or use a blocking `createObject` call |
| Claude 5.1 and later | none | Refused: take the tags out of your prompt; for the `withIncludedTags` hint, call `withInjectSystemPrompt(false)` | Works |
| Claude 5.1 and later | set | Refused: take the tags out of your prompt; for the `withIncludedTags` hint, call `withInjectSystemPrompt(false)` | Refused: stream without a budget, or use a blocking `createObject` call |

On adaptive models the token budget is mapped to an effort level rather than used as a hard cap:

| Budget (tokens) | Effort level |
|-----------------|--------------|
| < 1,024 | `LOW` |
| < 4,096 | `MEDIUM` |
| < 16,384 | `HIGH` |
| < 32,768 | `XHIGH` |
| ≥ 32,768 | `MAX` |

With `HIGH` effort (4,096–16,383), the model may skip thinking on tool-result turns in a multi-step
tool loop — use at least 16,384 (`XHIGH`) when reasoning across all iterations matters.

Known limitations:

- **Multi-turn (`respond()` API):** re-sending a prior assistant turn that contained thinking blocks
  drops the thinking content and signatures. Anthropic's API requires thinking blocks (including
  their encrypted signatures) to be passed back intact. Avoid combining an active thinking budget
  with `respond()` multi-turn flows.
- **Streaming:** native thinking SSE events are not yet extracted from the streaming path; thinking
  blocks are only available from blocking (`createObject`) calls.
- **Tag hint on adaptive models (v1.5.6):** `Thinking.withIncludedTags(...)` adds a system prompt
  hint asking the model to reason inside the named tags. Anthropic refuses that request with the
  `reasoning_extraction` reason whenever the model thinks natively: with a thinking budget on
  Claude ≥4.7, and by default on Claude 5.1 and later, even without a budget. Embabel does not
  remove the hint for these models — turn it off with `withInjectSystemPrompt(false)` and use native
  thinking instead.
- **Streaming with thinking on adaptive models (v1.5.6):** when thinking is enabled (e.g. with
  `Thinking.withTokenBudget(n)`), streaming structured output adds a format instruction asking the
  model to write its reasoning in `<think>` tags. Embabel adds it for every model, so on adaptive
  models (Claude ≥4.7) the request is refused with `reasoning_extraction` even when your own prompt
  contains no tags. Stream these models without a thinking budget, or use a blocking
  `createObject` call with native thinking. Forwarding native thinking from streaming calls is
  tracked upstream in issue #1716.

## Reasoning Effort (v1.5.5)

`LlmOptions.withReasoningEffort` sets how hard a reasoning model thinks, with one setting for every
provider. The levels are `NONE`, `LOW`, `MEDIUM`, `HIGH`, `XHIGH` and `MAX`:

```kotlin
LlmOptions.withModel("claude-sonnet-5-5").withReasoningEffort(ReasoningEffort.LOW)
```

- Set it for a role in configuration, e.g.
  `embabel.models.roles.best.anthropic.reasoning-effort=low`.
- A caller that chooses its own thinking (`withoutThinking()` or a token budget) does **not**
  inherit the role's effort. A caller's explicit effort takes precedence over the role's effort,
  subject to the provider limits below.
- Extraction-only thinking (`Thinking.withExtraction()`, `PromptRunner.thinking()`) chooses neither,
  so it inherits the role's effort — as does thinking configured or stored as `enabled: false` with
  `extract-thinking: true` and no token budget. To turn thinking off and still extract, add
  `opt-out: true`.
- Every `LlmOptions` JSON now includes `"reasoningEffort":null`, so readers that reject unknown JSON
  properties need this version before reading it.

| Provider | What is sent |
|----------|--------------|
| OpenAI | `reasoning.effort` on the Responses API. On Chat Completions, `reasoning_effort` is sent only to OpenAI's own endpoint and to compatible providers that opt in. A model rejects a level it does not offer. `withOpenAiReasoningEffort` takes precedence when both are set |
| Anthropic | `LOW`–`MAX` as `output_config.effort`, with thinking left at the model's default unless the caller set thinking. The effort takes precedence over the level a `Thinking.withTokenBudget` budget maps to; Embabel omits effort for models that do not support the parameter. `NONE` disables thinking on models whose catalog entry declares `thinking.can_be_disabled: true` in `anthropic-models.yml`, and fails with `UnsupportedOperationException` on any other model. On Claude Sonnet 5.5, `withoutThinking()` sends `between_tools`, which Anthropic rejects above `HIGH` — Embabel lowers `XHIGH` and `MAX` to `HIGH` and warns once per model |
| Google GenAI | `LOW`, `MEDIUM`, `HIGH` are sent as the Gemini `thinkingLevel` of the same name. A `withTokenBudget` budget and a level are never both sent (Gemini refuses a request that has both). `withoutThinking()` on a model whose `google-genai-models.yml` entry sets `thinking.can_be_disabled: true` sends only `thinkingBudget = 0`, with no level; on other models the level is still sent because the opt-out cannot turn their thinking off. `NONE`, `XHIGH` and `MAX` throw `UnsupportedOperationException` (Spring AI only sends levels up to `HIGH`; Gemini has no "off" level). Gemini 2.5 models are not supported — they only take a budget, and Google is retiring them (2.5 Pro/Flash shut down 2026-12-01) |
| Others | Ignored |

## Provider Notes

Embabel exposes thinking through a provider-neutral API (`PromptRunner.thinking()` /
`LlmOptions.thinking`). Provider integrations translate `Thinking` to match provider-specific
capabilities; no provider-specific configuration is required at the application level.

- **Anthropic** — native adaptive thinking fully supported for Claude ≥4.7 (see above). On Claude
  Sonnet 5.5, `withoutThinking()` sends `thinking: {"type":"between_tools"}` to skip up-front
  thinking before each response; Anthropic still returns short progress updates between tool calls
  as thinking blocks. Keep the same effort throughout a conversation using `between_tools`:
  Anthropic returns HTTP 400 if you change it mid-conversation.
- **OpenAI** — reasoning tokens (`reasoningContent`) from o-series models (o1, o3, o4-mini, etc.)
  are not yet extracted; thinking blocks will be empty even when the model reasons internally.
- **Ollama** — Embabel's auto-configured Ollama LLM services set `thinkingSupported = true`, so
  thinking requests are sent correctly, but the response `thinking` field is not yet extracted.
- **Google GenAI** — thinking extraction is partially supported via Spring AI
  (`includeThoughts`, `thinkingBudget`); behavior may vary by model and integration version.
  Opting out of thinking (`withoutThinking()`) sends `thinkingBudget = 0` only for models whose
  entry in `google-genai-models.yml` sets `thinking.can_be_disabled: true`; for other models the
  opt-out is ignored and a warning is logged once per model.

Some providers expose reasoning on the assistant message itself; others through generation metadata.
As a result, the presence and shape of extracted thinking blocks may vary by provider and Spring AI
integration version.
---

*Source: Embabel Agent v1.5.6 documentation — `references/thinking`*
