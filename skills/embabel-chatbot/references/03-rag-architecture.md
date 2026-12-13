# RAG Architecture Reference

Sources: `embabel/embabel-agent` @ tag `v1.5.5` — `embabel-agent-docs/src/main/asciidoc/reference/rag/page.adoc`
plus the `src/main` trees of `embabel-agent-rag-core`, `embabel-agent-rag-lucene` and `embabel-agent-api`.
Every type below was checked against the source tree at that tag.

> **No `RagBuilder`, `RagSource`, `FileRagSource`, `WebRagSource`, `DatabaseRagSource`,
> `ApiRagSource`, `CompositeRagSource`, `RagSystem`, `RagResult`, `FilterBuilder` or RAG
> `PromptTemplate` exists in Embabel.** Those names appeared in earlier revisions of this file and
> belong to a different library. The real surface is `ToolishRag` wrapping a `SearchOperations`
> store — retrieval is **tool-based and agentic**: the LLM decides when and how to search.

## Mental Model

```
SearchOperations store (Lucene / Neo4j / pgvector / Spring AI VectorStore / custom)
        │  vector + text + regex + expand
        ▼
ToolishRag  (an LlmReference AND a DelegatingTool)
        │  attached via .withReference(toolishRag) on the context.ai() chain
        ▼
LLM  →  decides per turn whether to call vectorSearch / textSearch / regexSearch / broadenChunk / zoomOut
```

Ingestion is a separate path: a `ContentReader` (Tika) parses documents into a hierarchical
content model, chunkers split it, `ChunkTransformer`s enrich the chunks, and the store indexes them.

## `ToolishRag`

`com.embabel.agent.rag.tools.ToolishRag` — a `data class` implementing `LlmReference`,
`DelegatingTool` and `EagerSearch<ToolishRag>`. Constructor (`@JvmOverloads`; defaults shown):

```kotlin
data class ToolishRag @JvmOverloads constructor(
    override val name: String,
    override val description: String,
    private val searchOperations: SearchOperations,
    val goal: String = DEFAULT_GOAL,
    val formatter: RetrievableResultsFormatter = SimpleRetrievableResultsFormatter,
    val vectorSearchFor: List<Class<out Retrievable>> = listOf(Chunk::class.java),
    val textSearchFor: List<Class<out Retrievable>> = listOf(Chunk::class.java),
    val hints: List<PromptContributor> = listOf(),
    val listener: ResultsListener? = null,
    val metadataFilter: PropertyFilter? = null,     // scope retrieval (multi-tenant)
    val entityFilter: EntityFilter? = null,         // label-based entity scoping
    val maxZoomOutChars: Int = ResultExpanderTools.DEFAULT_MAX_ZOOM_OUT_CHARS,
    val maxReadSectionChars: Int = SectionReadingTools.DEFAULT_MAX_READ_SECTION_CHARS,
    val childToolUsageNotes: String? = null,        // guidance shown only after the LLM descends
    val searchDefaults: SearchDefaults = SearchDefaults.DEFAULT,
    val entitiesOnly: Boolean = false,              // v1.5.5: exclude non-entity results such as chunks
) : LlmReference, DelegatingTool, EagerSearch<ToolishRag>
```

Typical construction (the documented chatbot example):

```kotlin
private val toolishRag = ToolishRag(
    "sources",
    "Sources for answering user questions",
    searchOperations,
)
```

Because it is a data class, `copy(...)` (and helpers like `withHint`, `withEagerSearchAbout`)
produce configured variants; eager-search state is kept in a lazily-initialized holder so copies
do not re-run initializers.

### Tools it exposes to the LLM

Based on the capabilities of the underlying `SearchOperations`, `ToolishRag` exposes:

| Tool group | Tool(s) | Purpose |
|------------|---------|---------|
| `VectorSearchTools` | `vectorSearch(query, topK, [threshold])` | semantic similarity search |
| `TextSearchTools` | `textSearch(query, topK, [threshold])` | BM25 full-text search, Lucene query syntax |
| `RegexSearchTools` | `regexSearch(regex, topK)` | pattern-based search |
| `ResultExpanderTools` | `broadenChunk(chunkId, chunksToAdd)`, `zoomOut(id)` | expand to adjacent chunks / parent section |

The LLM autonomously decides when to use these based on the user query.

### Similarity thresholds

`threshold` is **optional** on the search tools and normally the model should omit it: similarity
scores are not calibrated across embedding models, and full-text scores were re-scaled to `[0,1)`
— a cosine-style threshold (e.g. `0.8`) rejects every full-text hit. Prefer `topK`, or pass a low
threshold explicitly, or omit it (`SearchDefaults` supplies the floor when the LLM omits the
parameter).

### Eager search

`ToolishRag` implements `EagerSearch<ToolishRag>` (`withEagerSearchAbout(...)`): content can be
retrieved *before* the LLM is asked, and injected into the prompt. **Pitfall:** configuring eager
search against a store that does not implement `VectorSearch` throws `UnsupportedOperationException`.

## `SearchOperations`

`com.embabel.agent.rag.service.SearchOperations` is a tag interface marking the search
capabilities of a store. Subinterfaces (all in `com.embabel.agent.rag.service`):

| Interface | Adds |
|-----------|------|
| `VectorSearch` | `vectorSearch(TextSimilaritySearchRequest, Class<T>): List<SimilarityResult<T>>` |
| `TextSearch` | `textSearch(TextSimilaritySearchRequest, Class<T>): List<SimilarityResult<T>>` (Lucene syntax) |
| `RegexSearchOperations` | regular-expression search over stored content |
| `ResultExpander` | `expandResult(id, method, elementsToAdd, ...)` — surrounding context for a hit |
| `CoreSearchOperations` | convenience combination: `interface CoreSearchOperations : VectorSearch, TextSearch` |

A store implements the subinterfaces it supports; `ToolishRag` exposes only the tool groups the
store actually implements.

## Hierarchical Content Model

The store does not hold flat strings; it holds a typed content hierarchy
(`com.embabel.agent.rag.model` / `rag-core`):

| Type | Role |
|------|------|
| `Datum` | base retrievable record; carries a `metadata` map (the target of metadata filters) |
| `ContentElement` | supertype for all content in the RAG system |
| `ContentRoot` / `NavigableDocument` | root of a document hierarchy; required URI and title |
| `Section` | hierarchical division of content with a title |
| `ContainerSection` | a section containing other sections |
| `LeafSection` | a section containing actual text content |
| `Chunk` | traditional RAG text chunk, created by splitting `LeafSection` content |
| `ChunkStructure` | typed origin tracking for a chunk (document/section lineage) |

Each `Chunk` has two text fields:

- `text` — the indexed content, possibly enriched by a `ChunkTransformer` (used for embeddings/search)
- `urtext` — the **original, unmodified** chunk text (use for citations shown to users)

### Chunk URIs and heading ids

A section heading may end with an id attribute as pandoc/kramdown write it:

```markdown
## ToolishRag lifecycle {#toolishrag-lifecycle}
```

The id is stripped from the title and the section URI becomes the document URI with
`#toolishrag-lifecycle` as its fragment (replacing any fragment the document URI already has).
Chunks from that section carry it as their section URL, so a search result can link straight to the
heading. A heading without an id inherits the URI of the nearest heading above it that has one;
without any, the section gets the document URI.

## Ingestion Pipeline

```
document (file / URL)
  → ContentReader  (TikaHierarchicalContentReader: Markdown, HTML, PDF, Word, …)
  → ingestion policy (e.g. NeverRefreshExistingDocumentContentPolicy)
  → chunker (configurable sizes)
  → ChunkTransformer (AddTitlesChunkTransformer recommended)
  → SearchOperations store (embedded + indexed)
```

Documented ingestion shape (the `@Command`/`@Option` example from the rag docs — the older
`@ShellMethod` spelling is migrated away):

```kotlin
@Command("Ingest URL or file path")
fun ingest(@Option(defaultValue = "./data/document.md") location: String): String {
    val uri = if (location.startsWith("http://") || location.startsWith("https://")) {
        location
    } else {
        Path.of(location).toAbsolutePath().toUri().toString()
    }
    val ingested = NeverRefreshExistingDocumentContentPolicy.INSTANCE
        .ingestUriIfNeeded(luceneSearchOperations, TikaHierarchicalContentReader(), uri)
    return if (ingested != null) "Ingested document with ID: $ingested"
    else "Document already exists, no ingestion performed."
}
```

Packages: `com.embabel.agent.rag.ingestion` (`ChunkTransformer`, `policy/`, `transform/`).
In Markdown each heading starts a section; lines inside fenced code blocks are section content even
when they start with `#`.

### Chunking configuration

```yaml
ragbot:
  chunker-config:
    max-chunk-size: 800      # default 1500 characters per chunk
    overlap-size: 100        # default 200 characters overlap between consecutive chunks
```

Other option: `includeSectionTitleInChunk` (default `true`).

### Chunk transformation

A chunk saying "This approach improves performance by 40%" is useless without knowing what "this
approach" is. `ChunkTransformer` enriches chunks before indexing. The recommended default is
`AddTitlesChunkTransformer` (`com.embabel.agent.rag.ingestion.transform`), which prepends document
title, URI and section title:

```kotlin
@Bean
fun chunkTransformer(): ChunkTransformer = AddTitlesChunkTransformer.INSTANCE
```

Transforming `This approach improves performance by 40% ...` into:

```
# Title: Performance Optimization Guide
# URI: https://docs.example.com/performance
# Section: Caching Strategies

This approach improves performance by 40% compared to the baseline.
```

Custom transformers implement `ChunkTransformer` or extend `AbstractChunkTransformer`
(e.g. overriding `additionalMetadata(Chunk, ChunkTransformationContext)`);
`ChainedChunkTransformer` composes several.

## Result Filtering

Filters are applied transparently to all searches — **the LLM does not see or control them**,
ensuring security and data isolation in multi-tenant applications. Two kinds:

- **Metadata filters** — filter on the `metadata` map of `Datum` objects (chunks, sections, …)
- **Property filters** — filter on object properties of typed entities (fields of
  `NamedEntityData` or custom entity classes)

`PropertyFilter` (`com.embabel.agent.rag.filter`) is a sealed class hierarchy:

| Filter | Example |
|--------|---------|
| `Eq` / `Ne` | `PropertyFilter.eq("owner", "alice")`, `PropertyFilter.ne("status", "deleted")` |
| `Gt` / `Gte` / `Lt` / `Lte` | `PropertyFilter.gte("score", 0.8)` |
| `In` / `Nin` | `PropertyFilter.in("category", "tech", "science")` |
| `Contains` | `PropertyFilter.contains("tags", "important")` |
| `And` / `Or` / `Not` | `PropertyFilter.and(f1, f2)`, `PropertyFilter.or(f1, f2)`, `PropertyFilter.not(f)` |

`EntityFilter` (`com.embabel.agent.rag.filter`) extends `PropertyFilter` with label-based
filtering — currently `HasAnyLabel` (OR semantics over entity labels):

```kotlin
val entityFilter = EntityFilter.hasAnyLabel("Person", "Organization")
```

Wire filters into `ToolishRag` via the `metadataFilter` / `entityFilter` constructor parameters
(see above). **Pitfall:** filters match **top-level keys only** — `"address.city"` will not match.

There is also `AssetViewSearchOperations` (`com.embabel.agent.rag.service.support`) — a store-side
bridge that exposes conversation assets through the search surface (see 07-structured-output.md).

## Supported Stores

| Store | Module / repo | Notes |
|-------|---------------|-------|
| Lucene | `embabel-agent-rag-lucene` (`com.embabel.agent.rag.lucene.LuceneSearchOperations`) | vector + text + result expansion; in-memory or file persistence |
| Neo4j | `embabel-agent-rag-neo-drivine`, `embabel-agent-rag-neo-ogm` | graph relationships between content elements |
| PostgreSQL pgvector | `embabel/embabel-rag-pgvector` (separate repo) | hybrid: vector similarity + tsvector/tsquery full-text + pg_trgm fuzzy |
| Spring AI `VectorStore` | adapter (`SpringVectorStoreVectorSearch implements VectorSearch`) | any vector DB Spring AI supports |
| Custom | implement the `SearchOperations` subinterfaces | full control |

Lucene bean (documented example):

```kotlin
@Bean
fun luceneSearchOperations(modelProvider: ModelProvider, properties: RagbotProperties): LuceneSearchOperations {
    val embeddingService = modelProvider.getEmbeddingService(DefaultModelSelectionCriteria.INSTANCE)
    return LuceneSearchOperations
        .withName("docs")
        .withEmbeddingService(embeddingService)
        .withChunkerConfig(properties.chunkerConfig())
        .withIndexPath(Paths.get("./.lucene-index"))   // file persistence; omit for in-memory only
        .buildAndLoadChunks()
}
```

To support a new database, implement the relevant `SearchOperations` subinterface(s) — that is the
whole extension contract.