# Scoped reads, the store contract, and backend conformance (EXPERIMENTAL)

All of `com.embabel.dice.store` is **experimental** - the types and the capability list grow over
time, so a Kotlin `when` or Java `switch` over `StoreCapability` keeps an `else`/`default` branch.
Verified against `v0.5.0` (`features/scoped-reads.adoc`, `reference/store-contract.adoc`,
`how-to/verify-a-backend.adoc`, and the `com.embabel.dice.store` sources).

A scoped read returns propositions from a **named set of contexts and from no other**. The host
states the contexts, the filters every read keeps and the most a read may take. No read runs
without a spec, and no method of a spec returns a wider one.

## The types

| Type | What it states |
|------|----------------|
| `ContextReadScope` | The contexts a read may touch. At least one, each named by id. No id stands for every context. |
| `ScopedReadSpec` | The scope a read may touch now and the filters every returned proposition meets |
| `ReadCriteria` | Which propositions a read keeps. **No context field** - only a scoped read accepts it |
| `ReadQuery` | Criteria with an order and a limit |
| `ReadKeywordQuery` | The tokens of a keyword match, with criteria, an order among equal matches and a limit |
| `ReadVectorSearchRequest` | The text, the criteria, the result size and the score floor of a similarity search |
| `ReadBudget` | The most rows a read returns or counts, and the most vector candidates a similarity search has |
| `ScopedReads` | Query, count and keyword match that a store runs under a spec and a budget |
| `ScopedVectorSearch` | Similarity search that a store runs under a spec and a budget |

## Opening a view and reading under a budget

```java
var repository = new InMemoryPropositionRepository(embeddingService);
ReadBudget budget = ReadBudget.ofRows(200).withMaxVectorCandidates(5_000);
ScopedReads reads = repository.scopedReads();
ScopedVectorSearch search = reads instanceof ScopedVectorSearch vectors ? vectors : null;

ContextReadScope scope = ContextReadScope.ofValues("alice-session", "team-handbook");
ScopedReadSpec spec = ScopedReadSpec.of(scope);
ScopedReadSpec active = spec.narrow(
        c -> c.withStatus(PropositionStatus.ACTIVE).withMinConfidence(0.6));
ScopedReadSpec aliceOnly = active.narrowToContexts("alice-session");

ReadCriteria aboutAlice = ReadCriteria.empty().withEntityId("alice");
List<Proposition> recent = reads.query(
        aliceOnly, ReadQuery.of(aboutAlice).orderedByCreated().withLimit(20), budget);
int total = reads.count(aliceOnly, aboutAlice, budget);
List<Proposition> mentions = reads.matchKeywords(
        aliceOnly, ReadKeywordQuery.forTokens("peanut", "allergy").withLimit(10), budget);
if (search != null && budget.isVectorSearchAllowed()) {
    var nearest = search.findNearest(
            aliceOnly, ReadVectorSearchRequest.forText("What does Alice eat?").withTopK(5), budget);
}
```

Kotlin builds the same requests in blocks (`ReadCriteria { ... }`, `ReadQuery(...) { limit = 20 }`).
`ReadBudget.ofRows(n)` allows **no** similarity search until `withMaxVectorCandidates` sets a cap.

- In-memory and JSON-file views also implement `ScopedVectorSearch` when the repository has an
  embedder; similarity compares the selected embeddings and throws if they exceed the candidate cap.
- **Drivine** runs scope selection, filtering, keyword matching, ranking and limits in the database.
  Supported filters: status, level, raw confidence, importance, reinforce count, pin. Orders:
  creation time, reinforce count, importance. It offers a **row-only** view. SQLite uses Drivine's
  Unicode lower-casing (Kotlin's locale-independent), Neo4j uses Cypher `toLower`; matching is
  literal substring on both.
- A scope with no context, or a null/blank id in its collection, throws `IllegalArgumentException`;
  a null first id of `ofValues` throws `NullPointerException`.

## Narrowing guarantees and refusals

`narrow` adds one filter, `narrowToContexts` keeps some contexts; a narrowed spec reports only the
contexts it allows (`getScope()`, `toString()` and refusals name those only). No method returns a
wider spec. A criterion function returning null throws `NullPointerException` naming the function.
Criteria that set nothing add no filter (`narrow` returns the same spec). A filter carrying
`effectiveConfidenceAsOf` throws `IllegalArgumentException` - the criteria of each read set it.

| Failure | When |
|---|---|
| `ReadScopeViolationException` | A spec is narrowed to a context it does not allow (carries the allowed contexts) |
| `ReadBudgetExceededException` | A read needs more rows or vector candidates than its `ReadBudget` allows |
| `UnsupportedCapabilityException` | The store does not apply a `ReadCriterion` or `ReadOrder` the request sets |

The first two extend `ReadRefusedException` - a `RuntimeException`, **not** an
`IllegalArgumentException`.

## Trust model

| Who | Holds | Trusted with |
|---|---|---|
| The host | The `PropositionStore` and the access rules | Deciding which contexts and filters a caller gets and how much a read may take; building the scope, first spec and budget |
| Reading code | A `ScopedReads`/`ScopedVectorSearch` handle, a spec, a budget | Passing that spec - or one narrowed from it - and that budget to every read |
| The store | The spec, request and budget of each call | Applying them. It does **not** decide access |

In-process code can create its own specs and budgets (`ScopedReadSpec.of(scope)`). Keep the
repository view and spec/budget creation **in the host** when exposing scoped reads to a model -
that is what `ScopedMemory.forReads(reads, spec, budget)` is for (see `memory.md`).

## The store contract

Every store implements `PropositionStore`; a capability is an interface it implements **in
addition** and lists in the `StoreCapabilities` it publishes through `CapabilityReporting`.

| `StoreCapability` | Interface | Meaning |
|---|---|---|
| `FILTERED_VECTOR_SEARCH` | `FilteredVectorSearch` | Similarity search that filters **before** it picks the nearest K |
| `SCOPED_READS` | `ScopedReads` | Query, count and keyword match held to contexts and a budget |
| `SCOPED_VECTOR_SEARCH` | `ScopedVectorSearch` | Similarity search held to contexts and a budget |

```java
FilteredVectorSearch search = StoreCapabilities.find(store, FilteredVectorSearch.class); // null when absent
VectorFiltering filtering = StoreCapabilities.describe(store).getVectorFiltering();
```

`StoreCapabilities.describe` also states the unscoped similarity-search mode: `BEFORE_TOP_K` (the
store lists `FILTERED_VECTOR_SEARCH`), `AFTER_TOP_K` (nearest K of all propositions first, then the
filter removes failures - the result can be smaller than K or empty), `NONE`, or `UNDECLARED` for a
store that publishes nothing. A store built with no embedder leaves `FILTERED_VECTOR_SEARCH` out; a
wrapper passes a capability through by implementing and listing it.

Rules the contract states: a request's filter is a `PropositionQuery` selecting candidates (a filter
carrying an ordering or limit throws); every field set on the filter is applied; filtering, ranking,
ordering and limits run in the database, not the JVM; equal-ranking results come back in a stable
order. `UnsupportedCapabilityException` carries the `StoreCapability` and is thrown **in place of**
an empty or partial result.

`VectorSearchRequest` is immutable (chain in Java, block in Kotlin) and **must name a context**:
`forText` throws `IllegalArgumentException` when the filter has none. To search several contexts,
use `ScopedVectorSearch` with a `ContextReadScope` and a `ReadVectorSearchRequest`. Its `toString`
- like `ReadVectorSearchRequest`'s and `ReadKeywordQuery`'s - shows the length of the query text or
the token count in place of the text itself. `SimilarityScore` is the one similarity scale: cosine
similarity from -1 to 1, with a factory for each native scale.

## Verifying a backend - `dice-store-conformance`

A published module of abstract JUnit suites, one per store interface, in
`com.embabel.dice.conformance` (JUnit Jupiter is a compile dependency). Add it at **test scope**,
extend a suite and return your store from one method; each inherited test states one documented
behaviour, so a failing test names what the store does not keep. Nine suites cover
`PropositionStore`, `ExtractionRunStore`, `PropositionRunLinkStore`, `SweptBaselineStore`,
`DriftReportStore`, `ChunkHistoryStore`, `CollectorRecordStore`, `CollectorTraceStore` and
`ProjectionRecordStore`; `AbstractFilteredVectorSearchContractTest` reads the published
`StoreCapabilities` (filter-before-K for `FILTERED_VECTOR_SEARCH`, the `AFTER_TOP_K` promise for
that mode, skipped when neither is declared). `ConformanceEmbeddings` /
`ConformanceEmbeddingService` give the store vectors at known angles; `RedirectableEventListener`
suits a store built once (a Spring bean). A subclass in either language can override any case,
e.g. `@Disabled`.