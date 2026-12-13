# Proposition Pipeline Reference

## Table of Contents

- [Pipeline Architecture](#pipeline-architecture)
- [Core Components](#core-components) — `PropositionExtractor` / `LlmPropositionExtractor`,
  `PropositionReviser` / `LlmPropositionReviser`, the `MentionFilter` implementations
- [Building the Pipeline](#building-the-pipeline) — the immutable `with*` construction, minimal and full
- [Processing Sources](#processing-sources) — `process()` vs `processOnce()` vs `processText()`,
  incremental processing, `PersistUnit`
- [Source Analysis Context](#source-analysis-context) — the `with*` data class, `ContextId`
- [Event-Driven Integration](#event-driven-integration) — `ConversationAnalysisRequestEvent`
- [Java ergonomics added in 0.5.0](#java-ergonomics-added-in-050) — drafts, String context ids,
  outcomes without null slots
- [What else moved in 0.5.0](#what-else-moved-in-050) — `RagAdapterPropositionRepository`,
  javers removal, reinforcement stamping
- [Common Pitfalls](#common-pitfalls)

## Pipeline Architecture

```
Source → IncrementalAnalyzer → PropositionPipeline → Repository
```

The pipeline is the core of DICE. It processes text sources, extracts propositions, resolves entities, revises existing propositions, and stores results.

## Core Components

### PropositionExtractor

Extracts typed propositions from text using an LLM.

The pipeline type is `PropositionPipeline`, whose attested entry points at 0.5.0 are:

```
+process(chunks, context)                       PropositionResults
+processOnce(text, sourceId, context, historyStore)  ChunkPropositionResult?
+processText(text, sourceId, context[, additionalGrounding])  ChunkPropositionResult  // non-null
```

`processText` is `processOnce` without a history store, added in 0.5.0 so Java can process one
text without a null check - its result is **not** nullable. It uses the `sourceId` **as the chunk
id**, so each proposition's grounding carries your stable source id (`email:<threadId>`,
`file:<name>`, `url:<href>`) instead of an opaque UUID. The optional `additionalGrounding` ids
join each proposition's grounding before revision, so an id the stored proposition does not hold
counts as new evidence. It persists nothing - you still `persist(...)` the result. Note the
plural/singular split: the batch call yields `PropositionResults`, the deduplicated single call
yields a nullable `ChunkPropositionResult`. **There is no singular `PropositionResult` type.**
`process(...)` runs in two stages and calls `processChunk()` per chunk, isolating a failing chunk into
a typed failure rather than failing the whole run. `PropositionPipeline.process(...)` wraps your
resolver with an `InMemoryEntityResolver`. See `how-to/extract-from-documents.adoc`.

#### LlmPropositionExtractor

```java
@Bean
LlmPropositionExtractor llmPropositionExtractor(AiBuilder aiBuilder, ...) {
    return LlmPropositionExtractor
            .withLlm(llmOptions)
            .withAi(ai)
            .withPropositionRepository(propositionRepository)
            .withSchemaAdherence(SchemaAdherence.DEFAULT)
            .withTemplate("dice/extract_impromptu_user_propositions");
}
```

Verbatim from the v0.5.0 README (the quickstart block). The static `withX(...)` chain *is* the
constructor - there is no terminal `.build()` on these factories.

Since 0.5.0, Java **can** name the extractor's builder: `LlmPropositionExtractor.builder(llm)`
returns the top-level `LlmPropositionExtractorBuilder` (which also gained a public constructor
taking `LlmOptions`); `withLlm` and the nested builder are unchanged. The `withX` chain remains
the primary spelling - the builder is for Java call sites that want a named type.

Key configuration:
- **withLlm** — LLM options (model, temperature, etc.)
- **withAi** — Ai instance for LLM interaction
- **withPropositionRepository** — Repository for context-aware extraction
- **withSchemaAdherence** — the attested `SchemaAdherence` members are `STRICT`, `DEFAULT` and
  `RELAXED`. There is **no** `LOOSE` member; `RELAXED` is the permissive one.
- **withTemplate** — Resource path to extraction prompt template

### PropositionReviser

Revises existing propositions — merge identical, reinforce similar, contradict conflicting.

```java
public interface PropositionReviser {
    RevisionResult revise(Proposition newProp, Proposition existing, SourceAnalysisContext context);
}
```

Revision outcomes:
| Outcome | Meaning |
|---------|---------|
| `New` | No existing match — proposition is new |
| `Merged` | Identical — merged with existing |
| `Reinforced` | Similar — evidence accumulated |
| `Contradicted` | Conflicting — contradiction recorded |
| `Generalized` | Overlapping — generalized to cover both |

#### LlmPropositionReviser

```java
@Bean
PropositionReviser propositionReviser(Ai ai, LlmOptions llmOptions) {
    return LlmPropositionReviser
        .withLlm(llmOptions)
        .withAi(ai)
        .withPropositionRepository(propositionRepository);
}
```

Same shape as the extractor: a static `withX(...)` chain, no builder, no `.build()`.

### MentionFilter

Filters low-quality mentions before they enter the pipeline.

```java
public interface MentionFilter {
    // the verdict with no analysis context
    boolean isValid(SuggestedMention mention, String propositionText);

    // optional: human-readable rejection reason, or null if valid
    default String rejectionReason(SuggestedMention mention) { return null; }

    // 0.5.0: judges every mention of one proposition in one call, in mention order
    default List<ValidationResult> validateMentions(SuggestedProposition proposition,
                                                    SourceAnalysisContext context) { ... }
}
```

The default `validateMentions` asks `isValid` per mention and takes the reason from
`rejectionReason`, so filters written against `isValid` keep working. Override it when the verdict
depends on the context (known entities) or on the mentions taken together; it may be called from
several threads at once, so keep no per-call state, and a filter that wraps another must forward
it. A **test double** handed to the pipeline has to answer it: a mock that returns an empty list
for a proposition with mentions fails the chunk (one result per mention, or
`IllegalStateException`). `CompositeMentionFilter` and `ObservableMentionFilter` pass it through
to the filters they wrap. `ValidationResult` is `Valid` or `Invalid(reason)`, from
`com.embabel.dice.common.validation`.

#### Grounding and rejection handling (0.5.0)

The pipeline checks each mention an extractor returns against the text of its own proposition
before entity resolution, and emits one `UngroundedMentionsFound` event per chunk listing every
mention whose span is blank or absent from that text, with the reason. Comparison folds case,
ignores whitespace runs, Unicode composition/width forms and invisible characters, and the
typographic variants of quotes and dashes; in space-separated scripts the span must sit at word
edges. A mention naming a known entity of the context is grounded when the text names that entity;
a suggested id alone grounds nothing. By default ungrounded mentions are **kept**.

```java
var pipeline = PropositionPipeline
    .withExtractor(extractor)
    .withMentionGrounding(myGroundingFilter)          // replaces the built-in check
    .withMentionFilter(filter, RejectedMentionHandling.DROP)  // KEEP | LEAVE_UNRESOLVED | DROP
    .withUngroundedMentions(UngroundedMentionHandling.DROP);  // drops ungrounded before resolution
```

- `RejectedMentionHandling.KEEP` only reports a rejected mention; `LEAVE_UNRESOLVED` (the
  single-arg `withMentionFilter(filter)` default) keeps it on the proposition unresolved; `DROP`
  removes it.
- `GroundedMentionFilter` is the pipeline's grounding check as a `MentionFilter`.
- `ChunkPropositionResult.rejectedMentions` and `PropositionResults.rejectedMentions` list every
  rejected mention as a `RejectedMention` (chunk id, proposition position and text, reason, the
  check, and what the pipeline did). `Success::class.isData` is now **false** and its `equals`
  includes `rejectedMentions`.

**Behavioral (0.5.0):** a mention the filter leaves unresolved **stays unresolved** - entity
resolution no longer assigns it the id of an accepted mention with the same span and type
elsewhere in the chunk. The pipeline applies the filter itself for every `PropositionExtractor`
and passes `null` as the `mentionFilter` argument of `toSuggestedEntities`. When an extractor's
output does not line up with what it was given (by count or by span/type) and the chunk had a
mention dropped or left unresolved, the pipeline clears every id in the propositions that do not
line up and logs one warning. `withMentionFilter(filter, RejectedMentionHandling.KEEP)` restores
the earlier resolution behavior for rejected mentions.

#### SchemaValidatedMentionFilter

Validates mentions against the schema's validation rules.

```java
@Bean
MentionFilter mentionFilter(DataDictionary schema) {
    return new SchemaValidatedMentionFilter(schema);
}
```

#### PropositionDuplicateFilter

Catches LLM field-mapping errors where the model confused the proposition text with the mention
span. At 0.5.0 its constructor takes **no repository** - just a length threshold:

```java
@Bean
MentionFilter duplicateFilter() {
    return new PropositionDuplicateFilter();          // minPropositionLength = 50
}
```

It applies only when the proposition exceeds `minPropositionLength` (default 50 chars - short
propositions like titles and tickers may legitimately equal the mention). An earlier revision of
this guide showed `new PropositionDuplicateFilter(repository)`; that parameter does not exist at
0.5.0.

#### CompositeMentionFilter

Combines multiple filters.

```java
@Bean
MentionFilter mentionFilter(DataDictionary schema, PropositionRepository repository) {
    return new CompositeMentionFilter(List.of(
        new SchemaValidatedMentionFilter(schema),
        new PropositionDuplicateFilter(repository)
    ));
}
```

`ObservableMentionFilter` exists, but the `LoggingMentionFilterObserver` type shown in earlier
revisions of this guide is **not attested** anywhere in the upstream corpus, so no observer name is
given here — supply your own observer implementation. For reacting to analysis, the attested route is
the Spring events: `SourceAnalysisRequestEvent`, `ConversationAnalysisRequestEvent` and `DiceEvent`
(see `how-to/observe-and-react.adoc`).

## Building the Pipeline

### Minimal Pipeline

```java
@Bean
PropositionPipeline propositionPipeline(PropositionExtractor extractor) {
    return PropositionPipeline.withExtractor(extractor);
}
```

The pipeline is an immutable `with*` data class: each wither returns a **new** instance, so reassign
the result. There is **no** `PropositionPipeline.builder() … .build()` form and **no**
`LlmPropositionExtractor.builder()` / `LlmPropositionReviser.builder()` either (all 0 hits in the
corpus) — every one of these types is built by a static `withX(...)` chain with no terminal `.build()`.

### Full Pipeline (Recommended)

```java
@Bean
PropositionPipeline propositionPipeline(
        PropositionExtractor propositionExtractor,
        PropositionReviser propositionReviser,
        PropositionRepository propositionRepository,
        MentionFilter mentionFilter) {

    return PropositionPipeline
        .withExtractor(propositionExtractor)
        .withRevision(propositionReviser, propositionRepository)
        .withMentionFilter(mentionFilter);
}
```

Withers added in 0.5.0: `withNameNormalizer(NameNormalizer)` (see `entity-resolution.md`),
`withMentionGrounding(MentionFilter)`, `withMentionFilter(filter, RejectedMentionHandling)` and
`withUngroundedMentions(UngroundedMentionHandling)` (see the grounding section above). The
pipeline is still immutable - every `with*` returns a new instance.

## Processing Sources

### process() — Process All Content

```java
PropositionResults results = pipeline.process(chunks, context);
```

Processes all content in the source and may extract many propositions. The batch call returns
`PropositionResults` (plural). `process()` isolates a failing chunk into a typed failure, so one bad
chunk does not sink the run.

### processOnce() — Deduplicated Processing

```java
InMemoryChunkHistoryStore historyStore = new InMemoryChunkHistoryStore();

ChunkPropositionResult result = pipeline.processOnce(
    text,
    "source-123",
    context,
    historyStore
);
```

Returns a **nullable** `ChunkPropositionResult` — null when the chunk was already analysed. Uses
hash-based deduplication to prevent reprocessing identical content; `ChunkHistoryStore` records which
chunks have been analysed, and `dice-storage-autoconfigure` provides a bean for whichever backend you
selected.

### Incremental Processing

For a corpus that grows, use incremental analysis rather than reprocessing everything. The attested
types are `IncrementalAnalyzer<T,R>` (interface), `AbstractIncrementalAnalyzer` (the base with
windowing), `PropositionIncrementalAnalyzer`, `EntityIncrementalAnalyzer`, `IncrementalSource<T>`,
`IncrementalSourceFormatter<T>`, `ConversationSource`, `MessageFormatter`, `ChunkHistoryStore`,
`WindowConfig` and `ContentHasher` (package `com.embabel.dice.incremental`).

Construction is a plain **constructor with named arguments** — there is no `.builder()` on any of
these (0 hits). Verbatim from `README.md:326-331`:

```kotlin
val analyzer = PropositionIncrementalAnalyzer(
    pipeline = pipeline,
    historyStore = historyStore,
    formatter = MessageFormatter.INSTANCE,
    config = WindowConfig(windowSize = 20, overlapSize = 2, triggerInterval = 4),
    contentHasher = Sha256ContentHasher,  // pluggable
)

// Returns null if window content was already processed
val result = analyzer.analyze(source, context)
```

`AbstractIncrementalAnalyzer` applies dedup automatically inside its windowed processing: each
window's formatted text is hashed and checked against the `ChunkHistoryStore` before processing, and
`analyze(...)` returns **null** when the window content was already seen. An earlier revision of this
guide showed `AbstractIncrementalAnalyzer.builder(String.class, PropositionResults.class)…build()` and
withers named `withWindowConfig` / `withWindowSize` / `withOverlapSize` / `withReviser` — none of those
exist; windowing is configured by passing a `WindowConfig` to the constructor as above.

### PersistUnit - a chunk's output stored as one unit (0.5.0)

`IncrementalPropositionExtraction` stores each chunk through a `PersistUnitWriter`: the
sequential one unless `withPersistUnitWriter` binds another. `PersistUnit` holds the claims, the
entities they refer to and an optional extraction run; `write` returns a `PersistOutcome` -
`Stored`, or `Failed` with the step that failed, the original exception and the steps whose writes
may be left in the store. `PersistOutcome.persistedOrThrow()` returns the stored result or throws:
a `RuntimeException` cause is thrown as it is, a checked cause is wrapped in the unchecked
`PersistUnitFailedException`, so a Spring `@Transactional` method rolls back on either.
`PersistUnitWriter.inMemory` restores the in-memory stores when a unit fails, except relationships
already written to the entity repository.

## Java ergonomics added in 0.5.0

- **Step-by-step proposition building**: `Proposition.draft(contextIdValue, text, confidence)`
  returns a `PropositionDraft` with a `with*` step for every value except the context id and
  `toProposition()` at the end - so Java names each value where `Proposition.create` takes eleven
  positional arguments. `Proposition.toDraft()` starts a draft from an existing proposition;
  `PropositionDraft.withExactGrounding(List<String>)` replaces (not adds to) the grounding ids.
  Kotlin has the same steps in a block. `Proposition.create` and the constructor are unchanged.
- **Decay rate published**: `Proposition.DEFAULT_DECAY_K` (`2.0`);
  `Proposition.effectiveConfidence()`, `effectiveConfidenceAt(Instant)` and `withDecayApplied()`
  use the default rate.
- **Resolver without a bakeoff**: `EscalatingEntityResolver.create(repository)` and
  `withoutVector(repository)` build a resolver with no LLM bakeoff (both factories are
  `@JvmOverloads`; the bakeoff parameter is optional).
- **String context ids**: `getContextIdValue()` on `PropositionContradicted`,
  `UngroundedMentionsFound`, `BookmarkKey`, `HashKey`, `ProcessedChunkRecord`, `DreamLoopReport`,
  `CollectorRunContext`, `CollapseUndoCommand`, `DriftReport` and `DriftCheckResult`; static
  `of(...)` factories taking the id as a `String` where Java cannot call the constructors.
  `ConsolidationPass.runValue`, `DreamLoopOrchestrator.consolidateValue`/`consolidateNowValue`,
  `MemoryMaintenanceOrchestrator.maintainValue`, `CollectorRunner.runValue`/`collectValue` and
  `ChunkHistoryStore.clearByContextValue` each gained a `String` form beside the `ContextId` one.
  JSON no longer writes `contextIdValue` - it writes `contextId` (same string); stored files that
  still carry `contextIdValue` load as before.
- **Extraction outcomes without null slots**: `ExtractionExecutionStrategy.attemptAll(chunks,
  extract)` returns one `ChunkOutcome` per chunk (`getChunk()`, `getValue()`, `getException()`,
  `isSuccess()`, `isFailure()`); `executeAll` also takes a `java.util.function.Function` as a
  default method. `ConsecutiveFailureBreaker.attemptCall(Callable)` returns an
  `Outcome` with static `success`/`failure`/`skipped` factories (the constructor is internal).
- **Errors reach the caller**: extraction strategies and `process` no longer turn an `Error` into
  a null slot or a `Failed` chunk. An interrupt is carried back to the calling thread's flag.

## What else moved in 0.5.0

- `Neo4jRagPropositionRepository` is now **`RagAdapterPropositionRepository`** (same package):
  the store never used Neo4j itself - it joins any `PropositionStore` to embabel-agent's
  `NamedEntityDataRepository`. The old name stays as a deprecated subclass; new code uses the new
  name, which is `@ApiStatus.NonExtendable`.
- The `dice` module no longer depends on `org.javers:javers-core` (it never called it) and the jar
  no longer contains `cypher/find_entity_by_text_distance.cypher`. A host that relied on either
  must declare/copy it itself.
- `LlmPropositionReviser` and `DefaultMemoryConsolidator` reinforce through one internal helper:
  each merge keeps its own confidence step and cap, folds grounding, provenance and source ids into
  the stored proposition (`Proposition.absorbEvidence`), adds one to `reinforceCount`, and stamps
  `contentRevised` and `metadataRevised` with one instant. A reinforced proposition now carries the
  new proposition's source ids. `Proposition.getLastContentRevision()` returns when the text,
  mentions or confidence last changed, from the new `DiceMetadataKeys.CONTENT_REVISED`
  (`dice.content.revised`) metadata entry.

## Source Analysis Context

`SourceAnalysisContext` is an immutable `with*` data class. There is **no** `builder()…build()` form
and **no** `ContextId.of(...)` factory — `ContextId` is a Kotlin value class in
`com.embabel.agent.core`, constructed from its string (see `memory.md`). Attested form, verbatim from
`how-to/analyze-conversations.adoc`:

```java
var context = SourceAnalysisContext
        .withContextId(event.user.currentContext())
        .withEntityResolver(entityResolverForUser(event.user))
        .withSchema(dataDictionary)
        .withRelations(relations)
        .withKnownEntities(KnownEntity.asCurrentUser(event.user));
```

Each `withX` returns a new instance, so either start from `SourceAnalysisContext.withX(...)` or from
`new SourceAnalysisContext(dataDictionary, resolver, contextId)` and chain the withers. There is no
terminal `.build()` call.

Key context properties:
- **contextId** — Scopes propositions to a user/session
- **entityResolver** — Resolves entity mentions to canonical entities
- **schema** — DataDictionary for type validation (a `com.embabel.agent.core` type, not a DICE one)
- **relations** — Known relationships between entities
- **knownEntities** — Pre-defined entities (e.g., current user)

## Event-Driven Integration

Conversation analysis costs an LLM call, so it should not sit in the request path —
`ConversationAnalysisRequestEvent` exists for exactly this. Attested form, verbatim from
`how-to/analyze-conversations.adoc`:

```java
@Async
@Transactional
@EventListener
public void onConversationExchange(ConversationAnalysisRequestEvent event) {
    var context = SourceAnalysisContext
            .withContextId(event.user.currentContext())
            .withEntityResolver(entityResolverForUser(event.user))
            .withSchema(dataDictionary)
            .withRelations(relations)
            .withKnownEntities(KnownEntity.asCurrentUser(event.user));

    var source = new ConversationSource(event.conversation);
    var result = analyzer.analyze(source, context);
}
```

Two corrections against earlier revisions of this guide:

- The listener shown previously, `onDocumentProcessed(DocumentProcessedEvent)`, named a type that does
  **not** exist. The attested events are `SourceAnalysisRequestEvent`,
  `ConversationAnalysisRequestEvent` and `DiceEvent`.
- `SourceAnalysisContext` is a `with*` data class: either `SourceAnalysisContext.withX(...)` or
  `new SourceAnalysisContext(dataDictionary, resolver, contextId).withX(...)`. There is **no**
  `SourceAnalysisContext.builder() … .build()` form, and **no** `ContextId.of(...)` factory.

## Common Pitfalls

1. **Not persisting the results** — `process()` returns `PropositionResults` but does not auto-persist;
   persistence goes through the repository (`persist(...)` is attested as an operation).
2. **Not providing an entity resolver** — Without one, entity mentions create new entities every time.
   `PropositionPipeline.process(...)` wraps your resolver with an `InMemoryEntityResolver`.
3. **Not scoping by contextId** — Without context scoping, propositions from different users mix together.
4. **Using `SchemaAdherence.RELAXED` in production** — It admits arbitrary proposition structures. Use
   `STRICT` (or `DEFAULT`) for production. There is no `LOOSE` member.
5. **Not using deduplication** — processOnce with a historyStore prevents reprocessing identical content.
6. **Handing the pipeline a mocked `MentionFilter` without stubbing `validateMentions`** — the mock
   returns an empty list and the chunk fails.
7. **Constructing `PropositionDuplicateFilter(repository)`** — at 0.5.0 it takes only
   `minPropositionLength` (default 50), no repository.
8. **Expecting rejected/unresolved mentions to still resolve** — since 0.5.0 a mention the filter
   leaves unresolved stays unresolved; resolution no longer fills its id in from a same-span
   mention elsewhere in the chunk.
9. **Treating `processText` as persisting** — it returns the result; you still `persist(...)` it.
