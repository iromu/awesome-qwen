# Customizing Reference

Custom LLM integration, options converters, knowledge cutoff, and embedding models. See SKILL.md for the core workflow.

## Custom LLM Integration

Implement the `LlmService` interface or use `SpringAiLlmService` to wrap any Spring AI `ChatModel`.

### SpringAiLlmService

`SpringAiLlmService` implements `LlmService` and provides framework-agnostic LLM operations, including tool-loop and message-sender support.

```java
@Configuration
public class LlmsConfig {
    @Bean
    public LlmService<?> myLlm() {
        org.springframework.ai.chat.model.ChatModel chatModel = ...;
        return new SpringAiLlmService(
                "myChatModel",              // name — used for model selection
                "myChatModelProvider",      // provider — e.g. "OpenAI", "Anthropic"
                chatModel
            )
            .withOptionsConverter(new MyLlmOptionsConverter())  // convert LlmOptions → ChatOptions
            .withKnowledgeCutoffDate(LocalDate.of(2025, 4, 1)); // temporal awareness
    }
}
```

### Configuration Options

| Option | Required | Description |
|---|---|---|
| `name` | Yes | Model name used for selection |
| `provider` | Yes | Provider name (e.g. "OpenAI", "Anthropic", "Mistral") |
| `OptionsConverter` | No | Converts Embabel `LlmOptions` to provider-specific `ChatOptions` |
| `knowledge cutoff date` | No | Adds `KnowledgeCutoffDate` prompt contributor |
| `pricing model` | No | Enables cost tracking |
| `PromptContributor` | No | Additional contributors applied to every LLM call |

### OpenAI-Compatible LLMs

Built-in OpenAI-compatible providers are available as static factories on `OpenAiCompatibleModelFactory` — use them directly for user-supplied keys (e.g., BYOK):

```kotlin
// DeepSeek (OpenAI-compatible endpoint)
val service: LlmService<*> = OpenAiCompatibleModelFactory.deepSeek(userKey).buildValidated()

// Atlas Cloud (OpenAI-compatible endpoint)
val service: LlmService<*> = OpenAiCompatibleModelFactory.atlasCloud(userKey).buildValidated()
```

`buildValidated()` validates the key with a probe call. The provider's SDK does not retry a 401, 402
or 403 response, so a refused key is reported after one request. The SDK retries a 429 response
twice, so a rate-limited key is reported after three requests. The SDK also retries other failures
it treats as temporary, such as a failed connection.

Extend `OpenAiCompatibleModelFactory` to register your own OpenAI-compatible providers as beans:

```java
@Configuration
public class CustomOpenAiCompatibleModels extends OpenAiCompatibleModelFactory {

    public CustomOpenAiCompatibleModels(
            @Value("${MY_BASE_URL:#{null}}") String baseUrl,
            @Value("${MY_API_KEY}") String apiKey,
            ObservationRegistry observationRegistry) {
        super(baseUrl, apiKey, observationRegistry);
    }

    @Bean
    public LlmService<?> myGreatModel() {
        return openAiCompatibleLlm(
            "my-great-model",
            "me",
            LocalDate.of(2025, 1, 1),
            new PerTokenPricingModel(0.40, 1.6)
        );
    }
}
```

### Serving a model over the Responses API (v1.5.4)

`openAiCompatibleLlm` uses the OpenAI Chat Completions API. Some models need the OpenAI Responses
API instead: GPT-5.6 and GPT-6 models reject function tools over Chat Completions when reasoning is
enabled, and `*-pro` models are served only over Responses.

| Model type | API | Reasoning |
|------------|-----|-----------|
| Standard models | Chat Completions | On or off |
| GPT-5.6 and GPT-6 (including `*-pro`) | Responses | On or off |
| GPT-5.6 and GPT-6 (non-`*-pro`) | Chat Completions | Off only when using function tools |

For Responses-served models, build the service with `openAiResponsesLlm` from the same factory.
The OpenAI starter already registers `gpt-6-luna`, so a bean like this one is for an application
without the starter:

```kotlin
@Bean
fun luna(): LlmService<*> =
    openAiResponsesLlm(
        model = "gpt-6-luna",
        pricingModel = PerTokenPricingModel(
            usdPer1mInputTokens = 0.10,
            usdPer1mOutputTokens = 0.50,
        ),
        provider = "OpenAI",
        // Optional: the shipped OpenAI catalog's native structured-output settings
        nativeSupport = OpenAiModelLoader().loadAutoConfigMetadata().nativeSupportDefaults,
    )
```

> **Each LLM name must be registered once (v1.5.6).** The OpenAI starter already registers every
> catalog model, `gpt-6-luna` included, with its pricing. If two `LlmService` beans share a name,
> lookups by name use only the first matching service bean in the order the application context
> lists them, and startup logs a warning listing each registration's provider and whether it is
> priced. When the first has no pricing model, a run's reported cost is incomplete under the
> default budget, and a run with an explicit cost limit terminates early after calling that model,
> with an error naming it (see `termination.md`). Register your own service only under a name no
> starter registers, or without the OpenAI starter, and give it a pricing model.

- **Requests** — no sampling parameters are sent, and `LlmOptions.maxTokens` becomes
  `max_output_tokens` (which also covers reasoning tokens).
- **Storage (v1.5.6)** — when calling the adapter directly, set a Boolean under
  `OpenAiResponsesOptions.STORE` in `OpenAiChatOptions.extraBody`; a prompt option overrides the
  adapter's default options. Use a stored response ID under `OpenAiResponsesOptions.PREVIOUS_RESPONSE_ID`
  to continue a conversation. (The auto-configured equivalent is
  `embabel.agent.platform.models.openai.responses-store` — see `configuration.md`.)
- **Reasoning** — set the effort per call with `LlmOptions.withOpenAiReasoningEffort("low")`. It is
  sent as the Responses `reasoning.effort` whatever the `provider` name is.
- **Structured output** — native only when `nativeSupport` declares it; schemas that fail the
  native-output compatibility check fall back to prompt-based output. Without `nativeSupport`,
  structured output is prompt-based.
- **Media (v1.5.5)** — media attached to a user message is sent after the text: images as
  `input_image`, other media (such as a document from `withDocument`) as `input_file` — bytes as a
  `data:` URL with the media's name, a string or URL as given. OpenAI decides which file types it
  reads; a type it refuses fails the call with OpenAI's reason. (v1.5.4 rejected media here.)
- **Limits** — this transport does not stream. The endpoint must implement `/v1/responses`.

### BYOK: catalog-driven model building with `llm` (v1.5.5)

`llm` builds a model the way the shipped OpenAI catalog (`models/openai-models.yml`) declares it,
so you need not choose between `openAiResponsesLlm` and `openAiCompatibleLlm` yourself. For a
model the catalog lists by its exact id, on OpenAI's own endpoint, it picks the catalog's
transport, options and native structured output — GPT-6 gets the Responses API, GPT-4.1 gets Chat
Completions. Any other model, provider or base URL gets `openAiCompatibleLlm`, so a gateway that
only implements Chat Completions keeps working:

```kotlin
val astra: LlmService<*> = OpenAiCompatibleModelFactory(baseUrl = null, apiKey = apiKey)
    .llm(model = "gpt-6-astra", pricingModel = PricingModel.ALL_YOU_CAN_EAT, provider = "OpenAI")
```

The `validating()` probe and the returned service are built with `llm`, so an OpenAI key gets each
catalog model on the transport the catalog declares, GPT-6 included.

## Options Converters

Use an `OptionsConverter` to translate Embabel's `LlmOptions` into provider-specific options (e.g., Spring AI's `ChatOptions`). Chain it via `.withOptionsConverter()`:

```java
public class MyLlmOptionsConverter implements OptionsConverter {
    @Override
    public ChatOptions convert(LlmOptions options) {
        var builder = ChatOptions.builder()
            .model(options.getModel())
            .temperature(options.getTemperature());
        // Add provider-specific options here
        return builder.build();
    }
}
```

## Knowledge Cutoff

Set a knowledge cutoff date so the LLM knows its training data boundary:

```java
return new SpringAiLlmService("model", "provider", chatModel)
    .withKnowledgeCutoffDate(LocalDate.of(2025, 4, 1));
```

When a cutoff date is provided, Embabel automatically adds the `KnowledgeCutoffDate` prompt contributor to every call.

## Embedding Models

Embedding models are registered as beans of type `EmbeddingService`, wrapped via `SpringAiEmbeddingService`:

```java
@Configuration
public class EmbeddingModelsConfig {
    @Bean
    public EmbeddingService myEmbeddingModel() {
        org.springframework.ai.embedding.EmbeddingModel embeddingModel = ...;
        return new SpringAiEmbeddingService(
                "myEmbeddingModel",
                "myEmbeddingModelProvider",
                embeddingModel);
    }
}
```

## Key Points

- `SpringAiLlmService` wraps any Spring AI `ChatModel`
- Use `OptionsConverter` to map `LlmOptions` → provider-specific options
- Add a knowledge cutoff date for temporal awareness
- Use `OpenAiCompatibleModelFactory.<provider>(userKey).buildValidated()` for built-in OpenAI-compatible providers (DeepSeek, Mistral, Gemini, Atlas Cloud)
- Extend `OpenAiCompatibleModelFactory` for custom OpenAI-compatible providers
- Use `openAiResponsesLlm` for GPT-5.6/GPT-6 models served over the Responses API
- Embedding models use `SpringAiEmbeddingService` with the same pattern

## Closing BYOK Services (v1.5.5)

### Anthropic

`AnthropicModelFactory.build()` and `buildValidated()` return a service that implements
`AutoCloseable` (also when `detectProvider` selects Anthropic). The factory builds an Embabel
`SpringAiLlmService` around a Spring AI `AnthropicChatModel`, which uses two Anthropic SDK clients —
one synchronous, one asynchronous. Closing the service releases both clients immediately. Let
active calls finish and let streams complete or cancel their subscriptions before closing.

A copy such as `service.withKnowledgeCutoffDate(LocalDate.of(2026, 1, 1))` uses the same chat model
and clients — closing either service releases the shared clients, so finish using both instances
before closing either one.

`buildValidated()` closes its temporary probe service whether the probe succeeds or fails; on
success the returned service has its own clients. Closing a factory closes the clients it still
tracks; Spring closes a managed factory on application context shutdown.

With the BYOK starter's role resolution, the platform closes cached credential services on shutdown
and closes an unused service if another request already cached one for the same key and model.
Cache eviction only removes the cached reference — a caller can still use an evicted service,
sender, or streamer that holds the chat model. Once the chat model is eligible for garbage
collection, a cleaner can close its clients; this automatic cleanup can happen later.

### OpenAI-compatible

OpenAI-compatible BYOK chat and embedding services own the SDK clients created for them. Validation
uses the same client pair as the returned service and releases it if validation fails. Programmatic
callers can close the returned service through `AutoCloseable` after all work using its model is
finished, including calls from service copies, senders, and streams that have yet to complete or be
cancelled.

The BYOK starter closes unused duplicate builds and closes cached credential services on shutdown.
Cache eviction drops the cached reference so an evicted model can still serve callers holding it;
automatic cleanup can occur later, when the model becomes unreachable.

## InvalidApiKeyException (BYOK)

`InvalidApiKeyException` (in `com.embabel.common.byok`) is the only type a caller needs to catch.
When `buildValidated()` on an OpenAI-compatible or Anthropic factory throws it (for a chat or an
embedding model), the exception carries provider-specific details:

- `statusCode` is the HTTP status code of the provider's response. It is `null` when no status code
  could be found: the connection failed, the key was blank so no request was made, or the provider
  responded and the response then failed a local check.
- `cause` is the provider's own exception — use it for logging.

Providers do not use the same status code for the same reason (e.g. an unknown key gets 401 from
OpenAI and 400 from Google's OpenAI-compatible endpoint), so decide what a status code means only
after you know which provider responded. `detectProvider` tries several providers and throws a new
`InvalidApiKeyException` when all fail — that exception has no status code and no cause; to get each
provider's status code, call `buildValidated()` on each factory yourself.

*Source: Embabel Agent v1.5.6 documentation — `references/customizing`*
