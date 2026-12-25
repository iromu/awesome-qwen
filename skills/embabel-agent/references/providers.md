# Starters, providers, and what changed in v1.5.6

Moved out of `SKILL.md` so the main guide stays under the per-file token budget.
Verify against the pinned upstream docs before trusting any symbol here.

## Starters

| Starter | Use Case |
|---------|----------|
| `embabel-agent-starter` | Basic agent platform (web/console/microservice) |
| `embabel-agent-starter-shell` | Interactive CLI shell |
| `embabel-agent-starter-mcpserver` | MCP server (Streamable HTTP default, SSE deprecated — v1.5.3) |
| `embabel-agent-starter-jdbc` | Relational-database agent process persistence (v1.5.3) |
| `embabel-agent-cache-core` | Cache-backed (Redis/Hazelcast) agent process persistence — a module artifact, not a starter; version managed by `embabel-agent-dependencies` (v1.5.6 corrected the docs, which said `embabel-agent-starter-cache`) |
| `embabel-agent-starter-typesafe` | TypeSafe decision model (Jev) over the System One protocol (v1.5.4, experimental) |
| `embabel-agent-starter-cloudflare` | Cloudflare Workers AI decision models (CLEF, Jev) over System One (v1.5.4, experimental) |

Embabel release binaries are published to **Maven Central** — no snapshot
repository needed for stable releases.

## LLM providers

| Provider | Starter | Key Env Var |
|----------|---------|-------------|
| OpenAI | `embabel-agent-starter-openai` | `OPENAI_API_KEY` |
| OpenAI Custom (Groq, OpenRouter) | `embabel-agent-starter-openai-custom` | `OPENAI_CUSTOM_API_KEY` |
| Anthropic | `embabel-agent-starter-anthropic` | `ANTHROPIC_API_KEY` (+ `ANTHROPIC_WORKSPACE_ID` for a key not scoped to a workspace) |
| Google Gemini (OpenAI-compatible) | `embabel-agent-starter-gemini` | `GEMINI_API_KEY` |
| Google GenAI (Native, Gemini 3.x) | `embabel-agent-starter-google-genai` | `GOOGLE_API_KEY` |
| DeepSeek | `embabel-agent-starter-deepseek` | `DEEPSEEK_API_KEY` |
| OCI Generative AI | `embabel-agent-starter-oci-genai` | `~/.oci/config` |
| Mistral AI | `embabel-agent-starter-mistral-ai` | `MISTRAL_API_KEY` |
| LM Studio | `embabel-agent-starter-lmstudio` | _(none)_ |
| Ollama | `embabel-agent-starter-ollama` | _(none)_ |
| AWS Bedrock | `embabel-agent-starter-bedrock` | AWS credentials (standard Spring AI Bedrock) |
| Z.ai (Zhipu GLM, native client) | `embabel-agent-starter-zai` | `ZAI_API_KEY` |
| DashScope (Alibaba Qwen) | `embabel-agent-starter-dashscope` | `DASHSCOPE_API_KEY` |
| Docker Models | `embabel-agent-starter-dockermodels` | _(none)_ |
| MiniMax | `embabel-agent-starter-minimax` | `MINIMAX_API_KEY` |
| BYOK (user-supplied keys) | `embabel-agent-starter-byok` (Incubating) | _(runtime)_ |

Decision model providers (v1.5.4, experimental — serve `DecisionService`/`ClassificationService`, not `LlmService`; see `decision-providers.md`):

| Provider | Starter | Key Env Var |
|----------|---------|-------------|
| TypeSafe (Jev) | `embabel-agent-starter-typesafe` | `TYPESAFE_API_KEY` |
| Cloudflare Workers AI (CLEF, Jev) | `embabel-agent-starter-cloudflare` | `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` |

Provider-specific notes:

- **Z.ai** — native `spring-ai-zhipuai` client (not OpenAI-compatible). Supports
  GLM 5.2, native reasoning/thinking, temperature clamping `(0.0, 1.0]`.
  See `zai-provider.md`.
- **DashScope** — Alibaba Cloud Qwen 3.7 family (Max/Plus/Flash). OpenAI-compatible
  with parameter clamping. See `dashscope.md`.
- **Atlas Cloud** — OpenAI-compatible endpoint for BYOK deployments, built via
  `OpenAiCompatibleModelFactory.atlasCloud(userKey)`. See `customizing.md`.

Full provider configuration details: `configuration.md`.

## New in v1.5.6

- **Unpriced models under budgets** — a model without a pricing model counts as $0. Under the
  default `Budget()` ($2) it is warned once per model per process and the cost is reported
  **incomplete**; under a cost limit you set (`Budget(cost = ...)`, `withCost`,
  `copy(cost = ...)`, `EarlyTerminationPolicy.hardBudgetLimit`) the process **terminates early** at
  the next budget check with an error naming the model. `Budget(cost =
  Double.POSITIVE_INFINITY)` turns the check off. Snapshots record unpriced calls so a resumed run
  with a cap still stops; a `hardBudgetLimit` added through process control does not survive
  restore. See `termination.md`.
- **New cost-event fields** — `invocation.costKnown`, `invocation.costEstimated`, `reply` and
  `iteration` on `LlmInvocationEvent`. See `cost-tracking.md`.
- **Anthropic cache pricing refinements** — 1-hour TTL writes priced at 200% through the Anthropic
  API (Bedrock writes always at the 5-minute rate); a stream that does not report cache-write
  lifetime prices at the higher rate and marks the cost an estimate; bundled DeepSeek models carry
  cache-hit rates; new `usd_per1m_cache_write_long_input_tokens` pricing key. See
  `llm-integration.md`.
- **Claude 5.1 adaptive native thinking** — Claude 5.1+ thinks natively even without a budget
  (Embabel sends no thinking field); new refusal matrix for `reasoning_extraction` combinations;
  `withInjectSystemPrompt(false)` disables the `withIncludedTags` hint; streaming with thinking is
  refused on adaptive models (upstream #1716); on Claude Sonnet 5.5 `withoutThinking()` sends
  `between_tools` (rejected above `HIGH` — Embabel lowers `XHIGH`/`MAX` and warns once per model).
  See `thinking.md`.
- **Cache-backed persistence artifact corrected** — the artifact is `embabel-agent-cache-core`
  (there is no `embabel-agent-starter-cache`); activation via an `AgentCacheProvider` bean or
  `embabel.agent.platform.cache.provider=spring-cache` plus
  `require-atomic-compare-and-set=false` for the single-node Spring adapter. See `persistence.md`,
  `cache.md`.
- **OpenAI Responses storage** —
  `embabel.agent.platform.models.openai.responses-store=false` disables server-side response
  storage for auto-configured Responses models (stored IDs then cannot continue a conversation);
  direct adapter calls set `OpenAiResponsesOptions.STORE` in `extraBody`. See `configuration.md`,
  `customizing.md`.
- **Duplicate LLM service names warn at startup** — name lookups use the first matching bean in
  context order; an unpriced first bean makes reported cost incomplete (default budget) or
  terminates the run early (explicit cap). See `customizing.md`.
- **Tool-loop cap semantics** — `toolloop.max-iterations` caps an LLM call that sets no cap of its
  own and an agentic tool's own loop; `PromptRunner.withMaxToolIterations` and
  `AgenticTool.withMaxIterations` take precedence (`getMaxIterations()` is now `Integer`/`Int?`,
  null = global default); reaching the cap throws `MaxIterationsExceededException`. See
  `configuration.md`, `tools.md`.
- **UnfoldingTool guide-tool rules** — no guide tool when an inner tool shares the facade's name;
  `exclusive = true` keeps inner tools + guide only, and a later exclusive unfold removes the
  earlier facade's guide (calling it again then fails as an unknown tool). See `tools.md`.
- **FileToolStats** — read/write `FileTools` expose `fileToolStats`/`getFileToolStats()`:
  `numberOfChanges` (deduplicated change log), `bytesReceived` (UTF-8 bytes of successful
  `readFile` content), reset via `flushChanges()`/`flushReads()`. See `tools.md`.
- **Kotlin nullables in native structured output** — a `T?` primary-constructor property without a
  default is sent as a required nullable union (native path in `DEFAULT` mode); one with a default
  stays optional and forces fallback; `List<T>?`, nullable enums (`anyOf`) and shared nullable
  objects (`$ref`) also fall back. See `llm-integration.md`.
- **LM Studio base-URL normalization** — `/api[/v<digits>]` suffixes are stripped (LM Studio's own
  REST API, not the chat path) and a missing `/v<digits>` gets `api-version` (default `v1`); model
  listing always uses `<root>/api/v1/models`. See `configuration.md`.
- **OCI models are unpriced by default** — warned and reported incomplete under the default
  budget; an explicit cost limit stops the run after their first call. See `configuration.md`.
- **Decision calls are not cost-recorded** — they are not LLM or embedding invocations, so they
  appear in no cost report and no cost budget counts or stops them. See `decision-providers.md`.
- **Release-notes-only items** (from the GitHub release, not the asciidoc docs): Spring AI bumped
  to 2.0.3; DeepSeek V4 Flash/Pro priced at published peak rates; fixes for `ToolNotFoundException`
  from parallel tool batches, tool calls before a `returnDirect` result in the streaming loop,
  tool-loop iteration caps not reaching the loop, Map keys closed in generated output schemas, and
  tool results not reused when an LLM call is retried.

## New in v1.5.5

- **Confirmation Guarded Tool** — `ConfirmationGuardedTool` wraps a side-effecting tool so it runs
  only after the user confirms, via a paired verdict tool `confirm_<toolName>` (prefix and note
  customizable through `ConfirmationGuardOptions`). `ConfirmationMode.ASK_VIA_LLM` (default; the
  process keeps running while the LLM collects the answer) or `PAUSE_PROCESS` (throws
  `AwaitableResponseException` with a `ToolCallConfirmationRequest`, process `WAITING`). State lives
  on the blackboard as `ToolCallProposal`/`ToolCallVerdict`/`ToolCallOutcome`. See `tools.md`.
- **Reasoning Effort** — `LlmOptions.withReasoningEffort(ReasoningEffort.X)` (levels `NONE`–`MAX`)
  is one setting for every provider; settable per role
  (`embabel.models.roles.<role>.<provider>.reasoning-effort`). OpenAI gets `reasoning.effort` /
  `reasoning_effort`, Anthropic `output_config.effort`, Google GenAI `thinkingLevel`; others ignore
  it. Every `LlmOptions` JSON now includes `"reasoningEffort":null`. See `thinking.md`.
- **OpenAI Responses API continuation** — a Responses-served model returns a response ID
  (`ChatResponseMetadata.id`) that continues the server-side conversation via
  `OpenAiChatOptions.extraBody` + `OpenAiResponsesOptions.PREVIOUS_RESPONSE_ID`; send only the new
  input. See `llm-integration.md`.
- **Anthropic cache accounting** — cache reads/writes count as input tokens
  (`Usage.cacheReadInputTokens`/`cacheWriteInputTokens`, included in `Usage.promptTokens`, cost and
  early-termination budgets); thinking counts as output. Bundled Anthropic models carry the
  published cache rates. See `llm-integration.md`, `cost-tracking.md`.
- **A2A hardening** — server task retention (`embabel.agent.platform.a2a.server.task-retention`,
  default 1h) for `tasks/get`/`tasks/resubscribe`; client timeouts; agent calls go through the
  `a2aRestClient` bean (W3C `traceparent` propagation); inbound `contextId` propagates automatically
  across multi-agent chains (span tag `a2a.context_id`). See `integrations.md`.
- **BYOK: catalog-driven models + lifecycle** — `OpenAiCompatibleModelFactory.llm(...)` builds a
  model the way the shipped OpenAI catalog declares it (GPT-6 → Responses API, GPT-4.1 → Chat
  Completions); Responses BYOK now sends media (`input_image`/`input_file`); Anthropic and
  OpenAI-compatible BYOK services are `AutoCloseable` (shared SDK clients released on close). See
  `customizing.md`.
- **OpenAI API format overrides** —
  `embabel.agent.platform.models.openai.api-format-overrides[<model-id>]=CHAT_COMPLETIONS|RESPONSES`
  overrides the bundled API format for one model (e.g. keep `gpt-5.4-mini` on Chat Completions for
  streaming). See `configuration.md`.
- **JSON Schema generator customizer** — `SchemaGeneratorCustomizer` beans (victools
  `SchemaGeneratorConfigBuilder`) change how non-default types are described for structured output;
  applied after `@EnumAsOneOf` handling, tool input schemas unaffected. See `llm-integration.md`.
- **RAG section URIs** — chunks carry a `uri` (application `metadata["url"]`, else the leaf
  section's URL) so search results can link to the quoted section; the Markdown parser only treats
  headings outside code fences as headings and honours pandoc/kramdown id attributes
  (`## Title {#id}`) as section URI fragments. See `rag.md`.
- **Form binding across restore** — register the framework's `FormBindingRequestSerializer` bean to
  preserve a pending `FormBindingRequest` across snapshot restore. See `persistence.md`.
- **`returnDirect` in parallel mode** — the tool loop collects the batch before returning; with
  several direct-return requests it returns the last available result in tool-call order. See
  `tools.md`.
- **Model catalog refresh** — `gemini-4-carbon` is now the latest Gemini 4 (`gemini-4-neon` added
  between Carbon and Hydrogen); `gemini-2.5-pro`/`gemini-2.5-flash` deprecated by Google (shut down
  2026-12-01); several Mistral ids retired by Mistral with replacements named; docs examples use
  `gpt-6-luna`/`gpt-6-astra` and `claude-haiku-5-5`. See `configuration.md`.
- **Shell exit fixed** — `quit`/`exit` end the interactive shell (Spring Shell 4 compatibility);
  context-close behaviour configurable via `spring.shell.context.close` /
  `embabel.agent.shell.context-close`. See `production-deployment.md`.
- **`embabel-chat-store` groupId corrected** — the artifact is published under `com.embabel.agent`
  (docs previously said `com.embabel.chat`). See `chatbots.md`.

## New in v1.5.4

- **Decision & classification services (experimental)** — a new family of services that ask a
  model typed questions about one piece of state. `DecisionService` (extends
  `ClassificationService`) answers proposition, choice and rating questions; selected in a
  workflow via `Ai.decisions()` / `Ai.classifications()` (`ServiceSelector` terminals
  `defaultService()`/`named()`/`byRole()`/`using()`), registered in a `DecisionServiceRegistry`,
  and selected by name/role through `embabel.models.decision.*` /
  `embabel.models.classification.*`. Build specs with `DecisionSpec` / `ClassificationSpec`
  (Java builder + Kotlin DSL), read `DecisionResponse` by typed lookup or name, and project with
  `DecisionProjection`. See `decisions.md`, `decision-specs.md`, `decision-providers.md`.
- **System One protocol + decision model providers (experimental)** — a JSON protocol for
  decision models (`POST /v1/systemone`, `GET /v1/models`). TypeSafe's **Jev**
  (`embabel-agent-starter-typesafe`) and Cloudflare Workers AI's **CLEF** models
  (`embabel-agent-starter-cloudflare`) speak it; CLEF also runs locally via Ollama with no key.
  Prompted chat models decide through `LlmDecisionServiceFactory` (retry settings under
  `embabel.agent.platform.decisions.llm`). BYOK via `ByokFactory<DecisionService>.buildValidated()`.
  See `decision-providers.md`.
- **`@EnumAsOneOf`** — annotate an enum to emit `oneOf/const/description` instead of a bare
  `enum` array; each constant's `@JsonPropertyDescription` is sent to the model. Because OpenAI
  strict mode rejects `oneOf`, Embabel falls back to the prompt-based schema path for any call
  whose output type contains such a field. See `llm-integration.md`.
- **Responses API transport** — `openAiResponsesLlm` for GPT-5.6/GPT-6 models (which reject
  function tools over Chat Completions when reasoning is enabled, and are served only over
  Responses for `*-pro`); set reasoning effort per call with
  `LlmOptions.withOpenAiReasoningEffort(...)`. No streaming; v1.5.4 rejected media in messages
  (superseded in v1.5.5 — BYOK Responses services now send media, see above). See `customizing.md`.
- **Native thinking (Anthropic adaptive models)** — `ThinkingOrigin` enum
  (`PROMPT_EXTRACTED`/`NATIVE`); Claude 5.x and Claude ≥4.7 use the adaptive thinking API via
  `Thinking.withTokenBudget(n)`, mapped to an effort level. See `thinking.md`.
- **Generic `@LlmTool` parameters** — declare `List<Item>`, `Map<String, Item>`, `List<Long>`;
  Embabel uses the generic types for schema generation and JSON→object conversion. Spring
  CGLIB-proxied tool instances are supported (JDK dynamic proxies are not). See `tools.md`.
- **Gemini model refresh** — new `gemini-4-argon`, `gemini-3.8-flash`, `gemini-3.6-flash`,
  `gemini-3.5-flash-lite`, `gemini-embedding-2`; `gemini-3.5-flash` and
  `gemini-3.1-flash-lite-preview` deprecated. See `configuration.md`.
- **DeepSeek/Mistral per-provider timeouts** — `connect-timeout`/`read-timeout` now accepted under
  `embabel.agent.platform.models.deepseek` / `.mistralai`. See `configuration.md`.
- **UserMessage assets** — `UserMessage` now implements `AssetView`, so inbound files (user
  uploads) can be associated with a prompt. See `chatbots.md`.
- **Docker local models** — properties moved to `embabel.agent.models.docker.base-url` and
  `embabel.agent.platform.models.docker.*`; new `api-version` (default `v1`); `backoff-millis`
  default `2000` → `5000`. See `configuration.md`.

## New in v1.5.3

- **MCP transport: Streamable HTTP** — the MCP server now uses Streamable HTTP
  transport by default (`http://localhost:8080/mcp`); SSE
  (`http://localhost:8080/sse`) is `@Deprecated(forRemoval=true)`.
  `protocol: STREAMABLE` (default) or `STATELESS`. See `integrations.md`.
- **Agent process persistence** — checkpoint/restore for processes parked for
  external input (HITL). `AgentProcessSnapshotStore` SPI,
  `embabel-agent-starter-jdbc` (relational) and `embabel-agent-cache-core`
  (Redis/Hazelcast via `AgentCacheProvider`; the 1.5.3–1.5.5 docs called this
  `embabel-agent-starter-cache`, corrected in 1.5.6), `WAITING`/`LIFECYCLE`
  checkpoint policies, `BlackboardEntrySerializer` for blackboard values. See
  `persistence.md`, `cache.md`.
- **Action delays** — `@Agent(delay = ...)` sets a default delay tier
  (`Delay.NONE`/`MEDIUM`/`LONG`); `@Action(delayMs = ...)` overrides per action
  for rate-limited APIs. See `annotations.md`.
- **Deployment default as a role** — `embabel.models.default-llm` may name a
  role, resolved per call, so a BYOK deployment whose key arrives at runtime
  has a working default without a restart. New deployment default model:
  `gpt-5.6-luna`. See `llm-integration.md`, `configuration.md`.
- **Embedding roles under BYOK** — `default-embedding-model` may name a role;
  new `embabel.models.embedding-roles` map gives a role a model per provider.
  See `llm-integration.md`.
- **Durable asset content** — `MaterializableAsset`, `AssetStore`
  (built-in `FileSystemAssetStore`), `DurableAsset`;
  `conversation.getAssetTracker().addDurablyReturnedAssets(...)`. Explicitly
  opt-in. See `chatbots.md`.
- **Entity-only RAG results** — `entitiesOnly` on `ToolishRag` selects only
  matching entities from mixed results. See `rag.md`.
- **Provider timeouts** — `connect-timeout` / `read-timeout` under each
  OpenAI-compatible provider prefix (`openai`, `openai.custom`, `lmstudio`,
  `gemini`, `minimax`, `dashscope`, `zai`, `docker`); the generic
  `http-client.read-timeout` does not apply to them. See `configuration.md`.
- **Template renderer config** — `embabel.agent.platform.template.*`
  (prefix, suffix, `fail-on-unknown-tokens`,
  `nested-interpretation-enabled`). Substituted values are literal data by
  default. See `configuration.md`.
- **Retry policy** — `NonTransientAiException` reporting HTTP 429 (rate limit)
  is now retried; `NullPointerException` added to the non-retryable list. See
  `annotations.md`.
- **LM Studio** — no longer ships a stale OpenAI model catalog.
- **Structured output** — native structured output refinements: strict mode,
  schema fixes; OpenAI reasoning effort forwarded from `LlmOptions`.

## New in v1.5.2

- **Boot 4.1.1** baseline.
- **Validation manager exit policy** —
  `embabel.agent.api.validation.manager.skip-agent-deployment-on-error`
  rejects invalid `@Agent`s at startup when `true`. See `configuration.md`.
- **LLM retry events** — events raised when an LLM call is retried or fails;
  improved LLM retry policy and rate-limit detection.
- **Agent and Action delay policy** — foundation for the v1.5.3 `delay`
  attributes.
- **Nested Jinja interpretation** — configurable nested template
  interpretation (see `template.nested-interpretation-enabled`).
- **Agent process snapshot/restore foundation** — `AgentProcessRepository`
  assembly entry point, `AgentProcessSnapshotStore` SPI, JCache-backed
  reference implementation (shipped as the v1.5.3 persistence features).

## New in v1.5.1

- **Roles across providers** — `embabel.models.roles` gives each role a provider
  dimension (BYOK, failover). `RoleResolver` beans decide per user;
  `ModelSelectionContextHolder` carries the user context across threads.
  Unsatisfiable roles throw `NoSuitableModelException`, never a silent fallback.
  See `llm-integration.md`, `configuration.md`.
- **Embedding-based skill selection** — `EmbeddingSkillSelector` picks up to 2
  skills by embedding similarity (frontmatter `metadata: activation: embedding`,
  default threshold 0.30, fail-open). See `agent-skills.md`.
- **Atlas Cloud** — built-in OpenAI-compatible factory:
  `OpenAiCompatibleModelFactory.atlasCloud(userKey)`. See `customizing.md`.
- **Streaming scalar types** — `StringResult` wrapper for streaming plain-text
  scalars. See `streaming.md`.
- **Thinking tag control** — `Thinking.withIncludedTags(...)` /
  `withExcludedTags(...)`. See `thinking.md`.
- **Z.ai native provider** — first-class `embabel-agent-starter-zai` (GLM family,
  native thinking). See `zai-provider.md`.

---

*Source: Embabel Agent v1.5.6 documentation — `getting-started/installing` and release notes*
