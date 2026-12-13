# Structured Output Reference

Sources: `embabel/embabel-agent` @ tag `v1.5.5` — `reference/chatbots/page.adoc` (asset tracking,
durable asset content, message-level assets) and the `src/main` trees of `embabel-agent-api`
(`com.embabel.chat`: `Asset.kt`, `DurableAsset.kt`, `AssetTracker.kt`, `AssetView.kt`,
`Message.kt`, `MessageBuilders.kt`, `spi/AssetStore.kt`, `support/FileSystemAssetStore.kt`).

> **No `ChatOptions.responseFormat("json")`, no `ChatCompletionRequest`, and no
> `chatClient.supportsJson/Images/Tools/Vision()` exists in Embabel.** The JSON-mode incantations in
> earlier revisions of this file were invented. In a chatbot there is no "response format" switch:
> the `context.ai()` DSL returns an `AssistantMessage`, and structured *deliverables* (reports,
> datasets, generated files) travel as **assets**.

## Two kinds of "structured"

| Need | Mechanism | Where |
|------|-----------|-------|
| Structured *data* out of an LLM call (typed objects, JSON schemas) | `PromptRunner` / action return typing — the agent framework's structured-output surface | **embabel-agent** skill (not the chatbot layer) |
| Structured *artifacts* a conversation produces or consumes (files, reports, uploads) | the asset system: `Asset`, `AssetTracker`, message-level assets, durable content | this file |

The chatbot skill covers the second; the first lives in the companion skill. What follows is the
attested asset surface at v1.5.5.

## The asset model

`Asset` (`com.embabel.chat`) extends `LlmReferenceProvider`, `StableIdentified`, `Timestamped` —
every asset can be surfaced to the LLM as an `LlmReference`.

`AssetView` (`com.embabel.chat`) is the read surface: `assets: List<Asset>`, `references()`,
`since(instant)`, `mostRecent(n)`, `mostRecentlyAdded(n)`, and `AssetView.of(assets)`.

**v1.5.5:** both `AssistantMessage` and `UserMessage` implement `AssetView` (as does `Conversation`,
whose `assets` is a merged view — tracker assets first, deduplicated by id, then message assets
chronologically).

### Conversation-level tracking

```kotlin
conversation.assetTracker.addAsset(myAsset)
val trackedAssets = conversation.assetTracker.assets
```

Use conversation-level tracking when assets are created by tools or external processes, must remain
available across multiple messages, or you want explicit control over what is tracked.

### Message-level assets

```java
// Outbound assets on an assistant message
AssistantMessage assistantMessage = new AssistantMessage(
    "Here's the report you requested",
    null,                                   // name
    null,                                   // awaitable
    List.of(reportAsset, summaryAsset)      // assets
);
conversation.addMessage(assistantMessage);

// Inbound assets on a user message (e.g., user uploads) — v1.5.5
UserMessage userMessage = new UserMessage(
    "Please analyze this dataset",
    null,                                   // name
    List.of(uploadedAsset)                  // assets
);
conversation.addMessage(userMessage);
```

Kotlin builders: `UserMessageBuilder.assets(assets: Collection<Asset>)` sets assets before
`build()` (there is no assistant-message builder; construct `AssistantMessage` directly as above).

## Durable asset content (v1.5.5)

**Tracking an asset does not by itself make its content durable.** An asset whose content lives in
a temporary file or sandbox must be materialized before that location is removed. The durable-asset
system makes that explicit and opt-in:

| Type | Package | Role |
|------|---------|------|
| `MaterializableAsset` | `com.embabel.chat` (defined in `DurableAsset.kt`) | an `Asset` whose content *can* be copied to durable storage: `name`, `mimeType`, `openStream()` |
| `AssetStore` (SPI) | `com.embabel.chat.spi` | performs the copy: `store(MaterializableAsset): DurableAsset`, `open(DurableAsset): InputStream`, `delete(DurableAsset)` |
| `DurableAsset` | `com.embabel.chat` | portable metadata returned by the store: `id`, `name`, `mimeType`, `sizeBytes`, `contentHash` (SHA-256), opaque `storageUri`; `persistent() == true` |
| `FileSystemAssetStore` | `com.embabel.chat.support` | built-in store rooted at a `Path`; storage URIs are opaque and relative to the root, so the root can move |

Creating materializable assets:

```kotlin
MaterializableAsset.of(name) { inputStream }          // transient stream — NOT JSON-serializable
MaterializableAsset.fromBytes(name, bytes, mimeType)  // serializable (Base64) — safe to checkpoint
MaterializableAsset.fromPath(path, mimeType = ...)    // serializable path reference
```

Stream-based assets cannot be serialized into JSON (e.g. for blackboard checkpoints); to persist or
checkpoint messages carrying them, materialize into an `AssetStore` first and attach the resulting
`DurableAsset`.

### Wiring durability onto tools

`AssetTracker` wraps tools so any `MaterializableAsset` they return is copied to durable storage:

```kotlin
val durableTool = conversation.assetTracker
    .addDurablyReturnedAssets(
        generatingTool,
        FileSystemAssetStore(Path.of("/var/lib/my-application/assets"))
    )
// batch variant:
conversation.assetTracker.addAnyDurablyReturnedAssets(tools, assetStore)
```

Durable tracking is **explicitly opt-in** — the application must construct or inject an `AssetStore`
when wrapping the tool; no no-op store is installed automatically. When the wrapped tool returns a
`MaterializableAsset`, the store completes the copy *before* the durable result is added to the
tracker. `storageUri` is interpreted only by the `AssetStore` that created it (filesystem, object
storage, or another blob store).

Three separate responsibilities:

- `AssetTracker` keeps assets available to a **live conversation**.
- `AssetStore` owns the **content** after the process or temporary source that created it is gone.
- Conversation persistence stores **`DurableAsset` metadata** with messages so references survive a
  reload; resolve content after reloading via the configured store.

The application remains responsible for selecting the storage root (or providing another
`AssetStore`) and for deciding when durable content can be deleted.

## Assets ↔ RAG

`AssetViewSearchOperations` (`com.embabel.agent.rag.service.support`) is a store-side bridge that
exposes conversation assets through the search surface, so ingested/indexed content and conversation
assets can meet in one retrieval path (see 03-rag-architecture.md).

## Best practices

1. **Reply text stays plain.** `context.ai()...respondWithSystemPrompt(...)` returns an
   `AssistantMessage`; put structured deliverables in `assets`, not in encoded JSON inside the text.
2. **Materialize before the sandbox disappears.** Any asset backed by a temp file/sandbox must go
   through an `AssetStore` before that location is removed — tracking alone is not durability.
3. **Prefer serializable asset factories** (`fromBytes`, `fromPath`) when messages carrying assets
   must survive checkpointing or persistence; stream-based `of(...)` assets do not serialize.
4. **Validate what the LLM produces.** For typed/JSON outputs use the agent framework's structured
   surface (embabel-agent skill) and validate at system boundaries — the chatbot layer does not
   schema-constrain replies.