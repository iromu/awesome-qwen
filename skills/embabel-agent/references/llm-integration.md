# LLM Integration — Per-Call Configuration

Embabel supports any LLM backed by Spring AI. The central abstraction for selecting and configuring models is `LlmOptions`, which is passed through the `PromptRunner` fluent API or injected via the `Ai` interface.

## LlmOptions — Per-Call Configuration

`LlmOptions` is a fluent builder that specifies which model to use and its hyperparameters. It is deserializable, so you can set it in `application.yml`.

### Key Methods

| Method | Description |
|---|---|
| `withModel(String)` | Direct model name (e.g. `"gpt-4o"`) |
| `withRole(String)` | Role name mapped in config via `embabel.models.llms.<role>` |
| `withTemperature(Double)` | Creativity / randomness (`0.0`–`1.0`) |
| `withTopP(Double)` | Nucleus-sampling parameter |
| `withTopK(Integer)` | Top-K sampling parameter |
| `withPersona(String)` | Inject a system-message persona |

### Basic Usage

**Java**

```java
import com.embabel.common.ai.model.LlmOptions;
import com.embabel.common.ai.model.OpenAiModels;

LlmOptions creative = LlmOptions
    .withModel(OpenAiModels.GPT_4O_MINI)
    .withTemperature(0.8);

LlmOptions analytical = LlmOptions
    .withModel(OpenAiModels.GPT_4O_MINI)
    .withTemperature(0.2)
    .withTopP(0.9);
```

**Kotlin**

```kotlin
import com.embabel.common.ai.model.LlmOptions
import com.embabel.common.ai.model.OpenAiModels

val creative = LlmOptions
    .withModel(OpenAiModels.GPT_4O_MINI)
    .withTemperature(0.8)
```

### Factory Methods

| Factory | Purpose |
|---|---|
| `LlmOptions.withDefaultLlm()` | Resolve the configured `default-llm` |
| `LlmOptions.withModel(String)` | Hard-code a model name |
| `LlmOptions.withRole(String)` | Resolve via `embabel.models.llms.<role>` |
| `LlmOptions.fromCriteria(ModelSelectionCriteria)` | Pick model by capability criteria |

---

## Mixing Models

Break agentic flows into discrete action steps — each step can target a different model.

```java
@Action
public Story createStory(UserInput input, OperationContext context) {
    var writer = context.ai()
        .withLlm(LlmOptions.withModel(OpenAiModels.GPT_4O));

    Story draft = writer.createObject(
        "Write a story about: " + input.getContent(), Story.class);

    var reviewer = context.ai()
        .withLlm(LlmOptions.withModel(OpenAiModels.GPT_4O_MINI)
            .withTemperature(0.2));

    return reviewer.generateText("Critique this story:\n" + draft);
}
```

```kotlin
@Action
fun createStory(input: UserInput, context: OperationContext): String {
    val writer = context.ai()
        .withLlm(LlmOptions.withModel(OpenAiModels.GPT_4O))

    val draft = writer.createObject(
        "Write a story about: ${input.content}", Story::class.java)

    val reviewer = context.ai()
        .withLlm(LlmOptions.withModel(OpenAiModels.GPT_4O_MINI)
            .withTemperature(0.2))

    return reviewer.generateText("Critique this story:\n$draft")
}
```

---

## Role-Based Model Selection

Map role names to models in config, then reference them with `#` prefix or `withRole()`.

**application.yml**

```yaml
embabel:
  models:
    default-llm: gpt-4o-mini
    llms:
      cheapest: gpt-4o-mini
      best: gpt-4o
      reasoning: o1-preview
```

**Java**

```java
@LlmCall(llm = "#best")
String myAction();

ai.withLlmByRole("best")
    .create("Analyze this data", Report.class);
```

**Kotlin**

```kotlin
@LlmCall(llm = "#best")
fun myAction(): String

ai.withLlmByRole("best")
    .create("Analyze this data", Report::class.java)
```

---

## Roles Across Providers (v1.5.1)

The flat `llms` map above binds each role to one model of one provider. For BYOK applications or provider failover, `embabel.models.roles` gives each role a provider dimension — see `references/configuration.md` for the YAML shape and startup validation rules. Call sites are unchanged: `ai.withLlmByRole("cheapest")` resolves against whichever provider is active for the call, and an unsatisfiable role throws `NoSuitableModelException` at the point of use (never a silent fallback to `default-llm`).

## The Deployment Default as a Role (v1.5.3)

`default-llm` may name a role rather than a model:

```yaml
embabel:
  models:
    default-llm: cheapest       # <1>
    roles:
      cheapest:
        openai:
          model: gpt-6-luna
        anthropic:
          model: claude-haiku-5-5
```
<1> A role from `roles` or from the flat `llms` map, not a model name

A model name is resolved once, against the services registered at startup. A role is resolved per call, through the same resolver chain as any other role — so the default follows whichever provider key is active, and a deployment whose first key arrives after startup gets a working default without a restart. That is the case this exists for: under BYOK nothing is registered before the first key, so a default fixed at construction can only be the placeholder until the process restarts.

A model name that nothing registers falls back to the role chain as well, so `default-llm` keeps working whichever way it was meant. Nothing existing changes: a name that does resolve against a registered service is still resolved once and never sent through the resolvers.

A default that nothing can satisfy does not throw the way an unsatisfied role does. It falls back to whatever `default-llm` resolved to at startup — the placeholder, in a deployment awaiting a key — so the caller sees the same actionable "no LLM configured" error. Startup is stricter: with no placeholder to fall back to, a `default-llm` that names nothing this deployment has registered — whether a typo or a role whose every model is missing — is still fatal, and the message says which of the two it is.

## Embedding Roles Under Bring-Your-Own-Key (v1.5.3)

`default-embedding-model` may name a **role** rather than a model. A model name is resolved once, against the services registered at startup; a role is resolved on every call, through the same resolver chain roles use for chat. That difference matters only for a deployment whose provider key arrives after boot.

```yaml
embabel:
  models:
    default-embedding-model: documents   # <1>
    embedding-services:
      documents: text-embedding-3-small  # <2>
```
<1> A role, because `documents` is a key in `embedding-services`. Resolved per call.
<2> What the role means for a single-provider deployment.

Where the provider is not known until a key arrives, `embedding-roles` gives a role a model per provider — the embedding counterpart of `embabel.models.roles`:

```yaml
embabel:
  models:
    default-embedding-model: documents
    embedding-roles:
      documents:
        openai: text-embedding-3-small
        mistral: mistral-embed
```

It is flatter than `roles`, which maps to a whole `LlmOptions`. An embedding model takes text and returns a vector: there is no temperature to set, and the one parameter that does vary — the width — is the model's to state and the index's to follow.

Entries naming a model this deployment has not registered are reported at startup and tolerated, because that is what the shape is for: the model is built from a key supplied at runtime. Which column is read comes from the active key. Where there is no active key, it comes from the registered embedding services — but only where they agree on one provider. A deployment with two registered providers and no key reads `embedding-services` instead of picking a column, because the alternative would be a choice made by bean registration order.

### Resolving Roles in Code

Register a `RoleResolver` bean to decide what a role means per user rather than per deployment. Resolvers are consulted in `Ordered` order, ahead of the configuration, and returning `null` delegates to the next one:

```kotlin
@Component
class ByokRoleResolver(
    private val userKeyStore: UserKeyStore,
) : RoleResolver {

    override fun resolve(role: String, context: ModelSelectionContext): RoleResolution? =
        context.userId
            ?.let { userKeyStore.activeKeyFor(it) }
            ?.let { RoleResolution.Credential(ProviderCredential(it.provider, it.apiKey)) }
}
```

| Resolution Type | Behavior |
|---|---|
| `RoleResolution.Credential` | Hands back a key; the platform looks up the role under that provider, builds the service, and caches it per (provider, key, model) |
| `RoleResolution.Options` | Names a model and its tuning directly |
| `RoleResolution.Service` | Supplies an `LlmService` you built yourself |

`embabel-agent-starter-byok` already knows where to send a key for every provider BYOK supports — Anthropic, OpenAI, DeepSeek, Mistral, Gemini and Atlas Cloud. The resolver above is all the code a deployment using any of them needs.

The `ModelSelectionContext` a resolver receives comes from `ModelSelectionContextHolder`, which the application sets at its request boundary:

```kotlin
ModelSelectionContextHolder.with(ModelSelectionContext(userId = currentUserId)) {
    agentPlatform.runAgent(...)
}
```

The platform carries the context across the threads it starts itself (background agent runs, parallel actions, `OperationContext.parallelMap`), so setting it once at the request boundary is enough. It does not reach threads your own code spawns — capture it there with `ModelSelectionContextHolder.get()` and re-establish it inside the new thread.

### Adding a Provider of Your Own

For a provider the starter does not cover — a gateway, a proxy, a self-hosted endpoint — register a `CredentialEndpointResolver`. It says where a key goes and what the service built from it should call itself; the platform builds the client:

```kotlin
@Bean
fun ourGatewayEndpoint() = CredentialEndpointResolver { credential, _ ->
    if (!credential.provider.equals("OurGateway", ignoreCase = true)) null
    else CredentialEndpoint.OpenAiCompatible(provider = "OurGateway", baseUrl = GATEWAY_URL)
}
```

The case names the wire protocol, which decides the client: `OpenAiCompatible` (OpenAI itself, DeepSeek, Mistral, Gemini, Atlas Cloud and most gateways) or `Anthropic`. Both carry `pricingModel` (defaults to `PricingModel.ALL_YOU_CAN_EAT` — a BYOK call is billed to the user's key, not the deployment) and `knowledgeCutoffDate` (null unless you know it for the model the role named).

Your resolvers are asked first, in `Ordered` order, and the starter's built-in endpoints are the fallback — so answering for a provider the framework handles overrides it (that's how you route OpenAI through your own proxy). Return `null` for a provider you do not handle: a resolver that answers for everything would point someone else's key at your endpoint. If nothing handles the provider, the role fails with `NoSuitableModelException`.

For a wire protocol the framework has no client for, register a `CredentialLlmServiceFactory` instead and build the service yourself. That one names `LlmService` (an SPI type application code should not otherwise depend on), which is why it is the second choice.

### Reading What a Role Is Configured to Mean

`ModelProvider.configuredOptionsForRole(role)` answers "what does this deployment declare this role to be" — against the deployment's own provider, ignoring user keys and application resolvers. Use `resolveLlmOptions` when you need to know what a specific call will really do.

---

## The Ai Interface

`Ai` is the top-level entry point for all Embabel AI operations. Inject it like any Spring bean via constructor injection, or access it through `OperationContext.ai()`.

**Java**

```java
@Component
public record MyService(Ai ai) {
    public String tellJoke(String topic) {
        return ai.withDefaultLlm().generateText("Tell me a joke about " + topic);
    }
}
```

**Kotlin**

```kotlin
@Component
class MyService(private val ai: Ai) {
    fun tellJoke(topic: String): String =
        ai.withDefaultLlm().generateText("Tell me a joke about $topic")
}
```

| Method | Returns | Purpose |
|---|---|---|
| `ai.withDefaultLlm()` | `PromptRunner` | Runner using the configured default model |
| `ai.withLlm(LlmOptions)` | `PromptRunner` | Runner with custom model / hyperparameters |
| `ai.withLlm(String)` | `PromptRunner` | Runner with a model name (shortcut) |
| `ai.withLlmByRole(String)` | `PromptRunner` | Runner resolved by role name |

---

## PromptRunner Fluent API

`PromptRunner` is the interface used to send prompts to the LLM. Build it via `Ai` or `OperationContext.promptRunner()`.

| Method | Description |
|---|---|
| `createObject(String, Class<T>)` | Create a typed object; throws on persistent failure (with retry) |
| `createObjectIfPossible(String, Class<T>)` | Create a typed object; returns `null` on failure |
| `generateText(String)` | Simple text response |

### Fluent Chaining

```java
Story story = context.ai()
    .withDefaultLlm()
    .withToolGroup(CoreToolGroups.WEB)
    .withId("create-story")
    .creating(Story.class)
    .withExample("A children's story",
        new Story("Once upon a time..."))
    .fromPrompt("Create a story about: " + input);
```

```kotlin
val story = context.ai()
    .withDefaultLlm()
    .withToolGroup(CoreToolGroups.WEB)
    .withId("create-story")
    .creating(Story::class.java)
    .withExample("A children's story",
        Story("Once upon a time..."))
    .fromPrompt("Create a story about: ${input.content}")
```

| Method | Purpose |
|---|---|
| `creating(Class<T>)` | Enter the `Creating` sub-API for typed output |
| `withExample(String prompt, T example)` | Add a few-shot example (rendered as JSON) |
| `fromPrompt(String)` | Execute the call with the given prompt |

| Method | Purpose |
|---|---|
| `withImage(AgentImage)` | Attach an image for vision-capable models |
| `withDocument(AgentDocument)` | Attach a document (PDF, Office, etc.) |
| `withMessage(Message)` | Attach a raw Embabel `Message` |
| `withTool(Subagent.ofClass(...))` | Enable handoff to another agent |
| `withToolObject(Object)` | Expose `@Tool` methods on a domain object |
| `rendering(String)` | Use Jinja templates for the prompt |
| `withToolNotFoundPolicy(ToolNotFoundPolicy)` | Control tool-name recovery strategy |

### Full Chain Example

```java
String answer = context.ai()
    .withLlm(LlmOptions.fromCriteria(
            ModelSelectionCriteria.getAuto())
            .withThinking(Thinking.withTokenBudget(2048)))
    .withToolGroup(CoreToolGroups.WEB)
    .withId("research-topic")
    .createObject("Research and summarize: " + topic, Answer.class);
```

```kotlin
val answer = context.ai()
    .withLlm(LlmOptions.fromCriteria(
        ModelSelectionCriteria.getAuto())
        .withThinking(Thinking.withTokenBudget(2048)))
    .withToolGroup(CoreToolGroups.WEB)
    .withId("research-topic")
    .createObject("Research and summarize: $topic", Answer::class.java)
```

---

## Model Constants

| Class | Example Constants |
|---|---|
| `OpenAiModels` | `GPT_4O`, `GPT_4O_MINI`, `GPT_41`, `GPT_41_MINI`, `GPT_41_NANO`, `PROVIDER` |
| `AnthropicModels` | `CLAUDE_SONNET_4_5`, `CLAUDE_HAIKU_4_5`, `PROVIDER` |

```java
ai.withLlm(OpenAiModels.GPT_4O)
    .createObject("Analyze this", Report.class);

ai.withLlm(AnthropicModels.CLAUDE_HAIKU_4_5)
    .withImage(image)
    .generateText("Describe this image");
```

---

## Model Selection Criteria

Pick models by capability rather than name:

```java
LlmOptions.fromCriteria(ModelSelectionCriteria.getAuto());
LlmOptions.fromCriteria(ModelSelectionCriteria.getCheapest());
```

```kotlin
LlmOptions.fromCriteria(ModelSelectionCriteria.getAuto())
LlmOptions.fromCriteria(ModelSelectionCriteria.getCheapest())
```

---

## Quick Reference: Choosing an LLM

| Consideration | Guidance |
|---|---|
| **Complex return type** | Deeply nested structures need a stronger model |
| **Task nature** | Review docs — different models have different strengths |
| **Tool calling complexity** | Simple calls work on small models; complex orchestration needs a strong LLM |
| **Cost** | Try the cheapest model that works; switch if it fails |
| **Privacy** | Local models via Ollama or Docker are an option |

---

## Anthropic Prompt Caching

Anthropic exposes public APIs for explicit prompt caching control, providing significant cost and latency savings for multi-turn conversations.

### Caching Strategies

Embabel provides `AnthropicCachingConfig` with granular control over what gets cached:

| Strategy | What It Caches | Best For |
|----------|---------------|----------|
| `systemPrompt` | System prompt | Multi-turn conversations with fixed system prompt |
| `tools` | Tool definitions | Applications with large tool schemas |
| `conversationHistory` | Message history | Long conversations with many turns |
| `messageType` | Specific message content | Large documents or data blocks |

### Usage

**Java**

```java
import static com.embabel.agent.core.llm.AnthropicCachingConfigKt.withAnthropicCaching;

AnthropicCachingConfig cachingConfig = new AnthropicCachingConfig();
cachingConfig.setSystemPrompt(true);
cachingConfig.setTools(true);

LlmOptions options = LlmOptions.withModel(AnthropicModels.CLAUDE_SONNET_4_5);
options = withAnthropicCaching(options, cachingConfig);

var story = context.ai()
    .withLlm(options)
    .creating(Story.class)
    .fromPrompt("Write a story about: " + input);
```

**Kotlin**

```kotlin
val cachingConfig = AnthropicCachingConfig()
cachingConfig.systemPrompt = true
cachingConfig.tools = true

val options = LlmOptions.withModel(AnthropicModels.CLAUDE_SONNET_4_5)
    .withAnthropicCaching(
        AnthropicCachingConfig(
            systemPrompt = true,
            tools = true
        )
    )
```

### Advanced: Message-Type Caching

Cache specific message content (e.g., large reference documents):

```kotlin
val cachingConfig = AnthropicCachingConfig(
    messageType = listOf(0)  // Cache message at index 0
)
```

### Best Practices

- **System prompt caching** gives the biggest ROI — it's cached across all turns
- **Tool caching** helps when tool schemas are large (> 50 tools)
- **Conversation history** caching is useful for long conversations but can be expensive
- **Cache metrics** are available in the LLM response — monitor hit rates
- **TTL** can be configured per-cache entry for time-sensitive content

> **Tip:** Start with `systemPrompt = true` and `tools = true` for the best cost/latency ratio. Add conversation history caching as needed.

### Cache Accounting (v1.5.5)

Whatever the caching configuration above caches, Embabel counts. Cache reads and writes count as
input tokens: `Usage.promptTokens` includes them, and `Usage.cacheReadInputTokens` and
`Usage.cacheWriteInputTokens` report them separately. Token totals, cost and early-termination
budgets therefore include cached input.

- Bundled Anthropic models carry Anthropic's published cache-read and 5-minute cache-write rates.
- An Anthropic or Bedrock Claude model whose pricing model does not set cache rates prices cache
  reads at its input rate (cost is never under-stated) and cache writes at 125% of it. Through the
  Anthropic API, writes with the 1-hour cache TTL are priced at 200% instead. Embabel does not read
  the TTL of Bedrock writes, so it prices all of them at the 5-minute rate. 125% is Anthropic's
  5-minute cache-write rate for current models, but Anthropic sets prices per model, so set the
  cache rates explicitly for a model priced differently. This holds for configured models and for
  models built with `AnthropicModelFactory` (BYOK).
- When an Anthropic stream does not report the lifetime of its cache writes, they are priced at the
  higher of the two write rates and the cost is marked as an **estimate** (v1.5.6).
- Bundled DeepSeek models carry cache-hit rates (v1.5.6). Any other model without cache rates
  prices cache reads and 5-minute cache writes at its input rate.
- Anthropic and Bedrock models can override these rates in their `pricing_model`:
  `usd_per1m_cache_read_input_tokens` sets the cache-read rate,
  `usd_per1m_cache_write_input_tokens` the 5-minute write rate, and — through the Anthropic API —
  `usd_per1m_cache_write_long_input_tokens` the 1-hour write rate. For a Bedrock model that uses
  the 1-hour cache TTL, set `usd_per1m_cache_write_input_tokens`, because all of its writes are
  priced at that rate.
- **Streaming caveat:** Spring AI's Anthropic streaming adapter takes cache counts only from the
  final `message_delta` event (whose usage is cumulative per Anthropic's API schema). A gateway or
  provider that reports cache counts only in `message_start` records cached input as zero when
  streaming.

Embabel also provides extension methods that read Anthropic's own cache counts from the native
usage on the `Usage` object, for logging and checking cache hits. They **do not change** what is
counted.

---

## Native Structured Output

Native structured output enables the model provider to enforce a JSON Schema directly, rather than relying only on prompt instructions and Embabel's object construction.

### How It Works

1. Embabel generates a JSON Schema from the target class
2. The provider (e.g., OpenAI) validates the output against the schema natively
3. Output is guaranteed to match the accepted schema

### Usage

```java
var options = withNativeStructuredOutput(
    LlmOptions.fromModel(OpenAiModels.GPT_4O),
    NativeStructuredOutputMode.ENABLED
);
```

```kotlin
val options = LlmOptions.fromModel(OpenAiModels.GPT_4O)
    .withNativeStructuredOutput(NativeStructuredOutputMode.ENABLED)
```

### Modes

| Mode | Behavior |
|------|----------|
| `NativeStructuredOutputMode.ENABLED` | Try the native path when model capability and schema compatibility allow it |
| `NativeStructuredOutputMode.DISABLED` | Force Embabel's normal object construction path |
| `NativeStructuredOutputMode.DEFAULT` | Let Embabel decide from model capability, API shape, and schema compatibility |

### Limitations

- **Required fields**: OpenAI native structured output requires `required` to include every property. Optional Java reference fields are not treated as required unless annotated (e.g., `@NotNull` or `@JsonProperty(required = true)`)
- **Optional values**: Provider-native optionality usually needs nullable required properties, e.g. `type: ["string", "null"]`, rather than omitting the property from `required`. A Kotlin `T?` property gets this shape automatically: it is sent as required and typed as a nullable union, as an annotated Java `Optional<T>` is, so `data class Person(val name: String, val nickname: String?)` uses the native path in `DEFAULT` mode and the model answers `null` for a missing nickname. A `T?` property with a default value (`val retries: Int? = 3` or `= null`) or declared in the class body (`var retries: Int? = 3`) keeps its plain type and, unless annotated as required, stays optional, so the default applies when the model leaves it out — a class with such an optional property falls back in `DEFAULT` mode (v1.5.6)
- **Nested and nullable arrays**: In the `DEFAULT` mode, arrays of arrays (`List<List<T>>`) and nullable arrays (`Optional<List<T>>`, Kotlin `List<T>?`) fail the compatibility check, so Embabel falls back to normal object construction for them
- **Nullable enums and shared types**: A nullable enum is rendered with `anyOf`, and a nullable object whose type appears more than once in the schema is rendered as a `$ref`, sometimes inside `anyOf`. The `DEFAULT` compatibility check rejects both keywords, so Embabel falls back for these too — for Java `Optional<T>` and Kotlin `T?` alike (v1.5.6)
- **Streaming**: Native structured output is not supported for streaming by Spring AI currently
- **Provider coverage**: OpenAI-compatible `response_format` is the primary supported path. Models built on the OpenAI Responses API send the same schema as `text.format` (see `customizing.md` for their `nativeSupport` settings). Anthropic native structured output is currently disabled by default until its semantics are verified

### Per-Constant Enum Descriptions with `@EnumAsOneOf` (v1.5.4)

By default, an enum is emitted in the JSON Schema as a bare list of values. When the model needs to
choose between constants, a bare list gives it no information about what each value means. Annotate
the enum class with `@EnumAsOneOf` and each constant with `@JsonPropertyDescription` to emit
per-constant descriptions instead:

```java
@EnumAsOneOf
public enum Priority {
    @JsonPropertyDescription("Needs same-day response") URGENT,
    @JsonPropertyDescription("Standard turnaround") NORMAL,
    OTHER
}
```

Embabel then emits the schema as a `oneOf` of `const`/`description` entries:

```json
{ "type": "string", "oneOf": [
    { "const": "URGENT", "description": "Needs same-day response" },
    { "const": "NORMAL", "description": "Standard turnaround" },
    { "const": "OTHER" }
] }
```

The enum can appear anywhere in the output type — a direct field, a collection element
(`List<Priority>`), or nested inside another record. Constants without `@JsonPropertyDescription`
appear with only a `const` entry; if no constant carries a description, the annotation has no effect
and the bare `enum` array is used. `@JsonValue`/`@JsonProperty`/custom Jackson serialisers are
honoured — the `const` is whatever Jackson would write.

> **Note:** `@EnumAsOneOf` trades the native structured-output path for per-constant descriptions.
> The `oneOf` keyword is rejected by OpenAI strict mode, so Embabel falls back to the prompt-based
> schema path for any call whose output type contains a `@EnumAsOneOf` field. The
> `@JsonPropertyDescription` text is still sent to the model through the prompt schema on all
> providers.

### Customizing the JSON Schema Generator (v1.5.5)

Embabel generates the JSON Schema for structured output with [victools
jsonschema-generator](https://central.sonatype.com/artifact/com.github.victools/jsonschema-generator).
The default configuration already describes Java `Optional<T>` and Kotlin `T?` primary-constructor
property without a default value, of a scalar or an object, as a nullable type, and arrays of
scalars and of objects as arrays; native structured output accepts both when the properties are
required (see Limitations above). Other types are not described
correctly by the default configuration — collections and optional values of other JVM languages,
custom value types. To change how such a type is described, declare a `SchemaGeneratorCustomizer`
as a Spring bean. It receives the victools `SchemaGeneratorConfigBuilder` for structured-output
calls (streaming or not), so it can add victools modules, custom definitions or other settings:

```kotlin
val tagsAsArray = SchemaGeneratorCustomizer { builder ->
    builder.forTypesInGeneral().withCustomDefinitionProvider(
        CustomDefinitionProviderV2 { javaType, context ->
            if (javaType.erasedType == Tags::class.java) {
                CustomDefinition(context.generatorConfig.createObjectNode().put("type", "array"))
            } else {
                null
            }
        }
    )
}
```

- Customizers are applied in bean order (`@Order`), after Embabel's own configuration. When several
  custom definition providers return a definition for the same type, victools uses the one
  registered first, so the earlier customizer wins.
- Native structured output uses the customized schema; in the `DEFAULT` mode unsupported shapes
  still fall back to the prompt-based schema (see Limitations above).
- Tool input schemas are not affected.
- `SchemaGeneratorCustomizer` beans are applied after `@EnumAsOneOf` handling, so a custom
  definition cannot replace the `oneOf` schema of an `@EnumAsOneOf` enum — but it can define the
  schema of any other enum.

---

## Smaller and Local Model Tuning

Smaller chat models behave differently from frontier models. Embabel compensates for common issues:

### Empty Response Handling

Weaker open-weights models (e.g., `gpt-oss-20b`, some Qwen variants) sometimes return blank text with no further tool calls. Activate empty-response retries:

```yaml
embabel:
  agent:
    platform:
      toolloop:
        empty-response:
          max-retries: 1  # Feed a synthetic nudge back to the model
          nudge-message: "Please continue with your response."
```

### Tool-Name Confusion

Smaller models more frequently call tools by approximate names. The default `AutoCorrectionPolicy` handles this by feeding back a "did you mean X?" suggestion. Tune retries if needed:

```yaml
embabel:
  agent:
    platform:
      toolloop:
        tool-not-found:
          max-retries: 3  # Default: 3
```

### ToolNotFoundPolicy

Control tool-name recovery strategy:

| Policy | Behavior |
|--------|----------|
| `AutoCorrectionPolicy` (default) | Feeds back "did you mean X?" suggestion to the model |
| `ImmediateThrowPolicy` | Throws immediately on unknown tool name — no retry |

Set programmatically:

```kotlin
ai.withDefaultLlm()
    .withToolNotFoundPolicy(ImmediateThrowPolicy())
    .createObject("...", Result::class.java)
```

### Iteration Headroom

Recovery costs LLM calls. If you enable retry policies, raise `max-iterations` so a turn that needs an extra round trip doesn't run out of budget, or raise the cap for a single call with `PromptRunner.withMaxToolIterations` (v1.5.6):

```yaml
embabel:
  agent:
    platform:
      toolloop:
        max-iterations: 30  # Default: 20
```

These settings are off-by-default so existing deployments using strong models behave exactly as before. Turn them on per-deployment when the model you've picked benefits from them.

---

## Continuing an OpenAI Responses API Conversation (v1.5.5)

Models routed through OpenAI's Responses API return a response ID that can be used to continue the
server-side conversation without resending its earlier turns. The ID is available as the standard
Spring AI `ChatResponseMetadata.id` value. Pass that value on the next call through
`OpenAiChatOptions.extraBody` using `OpenAiResponsesOptions.PREVIOUS_RESPONSE_ID`:

```kotlin
val firstResponse = model.call(Prompt("Tell me a short story"))

val continuationOptions = OpenAiChatOptions.builder()
    .model("gpt-5.5-pro")
    .extraBody(mapOf(OpenAiResponsesOptions.PREVIOUS_RESPONSE_ID to firstResponse.metadata.id))
    .build()

val nextResponse = model.call(Prompt(listOf(UserMessage("Give it a happier ending")), continuationOptions))
```

- Send only the new input when using a previous response ID — resending the complete local history
  would duplicate context already retained by OpenAI.
- Applications are responsible for persisting the latest response ID and should apply their OpenAI
  account's data-retention requirements to it.
- This option applies only to models whose catalog entry selects the Responses API. It does not add
  server-side tool execution; Embabel continues to own and execute the tool loop.

---

## Custom Embedding Service

Implement a custom embedding service independent of Spring AI for providers not supported by Spring AI, custom pre/post-processing, or proprietary embedding APIs.

### The EmbeddingService Interface

```java
public interface EmbeddingService {
    float[] embed(String text);
    List<float[]> embed(List<String> texts);
    int getDimensions();
    String getName();
    String getProvider();
}
```

```kotlin
interface EmbeddingService {
    fun embed(text: String): FloatArray
    fun embed(texts: List<String>): List<FloatArray>
    val dimensions: Int
}
```

Register as a Spring bean and it will be automatically discovered by the RAG subsystem.

---

*Source: Embabel Agent v1.5.6 documentation — `references/llms` and `references/types`*
