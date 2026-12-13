# Schema Management, Vector/Full-Text Search, Keyset Pagination

Grounded at drivine4j v11.0.0 (tag v11.0.0, commit 02d495a; verified against src at the same tree).

Drivine manages vector indexes, full-text indexes, range indexes, Neo4j TEXT indexes and uniqueness
constraints across **Neo4j, Memgraph, FalkorDB, Oracle, Postgres and SQLite** with idempotent,
drift-aware `ensure` semantics. Opt-in: declare nothing, pay nothing. Neptune and generic openCypher
have no schema management — operations fail loudly (`UnsupportedSchemaGrammar`) rather than silently
no-op.

The search entry points (`loadNearest`, `loadMatching`, `seek`) are declared on
`GraphObjectOperations`, which both `StatelessGraphObjectManager` and the deprecated
`GraphObjectManager` implement.

## Table of Contents

1. [Naming: there is no vectorSearch / fullTextSearch](#naming)
2. [Imperative Schema API](#imperative-schema-api)
3. [Specs](#specs)
4. [Declarative: SchemaCatalog](#declarative-schemacatalog)
5. [Declarative: Annotations on Fragments](#declarative-annotations-on-fragments)
6. [SchemaManager, Runtime Schema, Versioning, Configuration](#schemamanager-runtime-schema-versioning-configuration)
7. [Capability Flags](#capability-flags)
8. [Vector Search: loadNearest](#vector-search-loadnearest)
9. [Full-Text Search: loadMatching](#full-text-search-loadmatching)
10. [Keyset Pagination: seek](#keyset-pagination-seek)
11. [Engine Support Matrix](#engine-support-matrix)
12. [Pitfalls](#pitfalls)

## Naming

The docs use loose labels "vector search", "full-text search" and "keyset pagination". Those
describe real features, but **`vectorSearch` and `fullTextSearch` do not exist as API names**. Use
the code names:

| Feature | Public call | Declaring annotation | Spec |
|---------|-------------|----------------------|------|
| vector kNN | `loadNearest(...)` on the operations interface | `@VectorIndex` | `VectorIndexSpec` |
| vector kNN among a set of ids | `loadNearestAmong(...)` | `@VectorIndex` | `VectorIndexSpec` |
| full-text | `loadMatching(...)` | `@FullTextIndex` | `FullTextIndexSpec` |
| range index | `indexes.ensure` / `ensureRange` | `@RangeIndex` | `RangeIndexSpec` |
| Neo4j TEXT index | `indexes.ensure` | `@TextIndex` | `TextIndexSpec` |
| uniqueness | `constraints.ensure` / `ensureUnique` | `@Unique` | `UniquenessConstraintSpec` |
| keyset | `seek { }` in the query DSL | mirror the cursor with `@RangeIndex` | — |

Internal machinery you may meet in stack traces — none is an entry point: `VectorIndexResolver`,
`FullTextIndexResolver`, `ScoredSearchPlanner` (`VectorSearchPlanner`, `FullTextSearchPlanner`),
`GraphViewVectorSearchBuilder`, `FragmentVectorSearchBuilder`, `KeysetPlanner`,
`QueryIndexAdvisor`, `SchemaPlanDriver`, the per-engine `*SchemaGrammar` / `CypherGrammar` classes.

## Imperative Schema API

Every `PersistenceManager` exposes `indexes: IndexManager` and `constraints: ConstraintManager`.
All operations are idempotent, drift-aware, and **run in auto-commit mode regardless of any
surrounding `@Transactional` context — schema DDL cannot run inside an open data transaction**
(`IndexManager` KDoc; doc 10). Gate on `PersistenceManager.supportsSchemaManagement` rather than
matching `type` against known engine names (see `references/persistence-manager.md`).

```kotlin
// Idempotent — call on every startup
val result = persistenceManager.indexes.ensure(
    VectorIndexSpec(label = "Proposition", property = "embedding", dimensions = 1536)
)
persistenceManager.indexes.ensure(RangeIndexSpec("Proposition", "contextId"))
persistenceManager.indexes.ensure(RangeIndexSpec("Message", listOf("sessionId", "createdAt")))  // composite
persistenceManager.indexes.ensure(FullTextIndexSpec("Chunk", "text"))                            // single property
persistenceManager.indexes.ensure(FullTextIndexSpec("Entity", listOf("name", "description")))    // multi-property
persistenceManager.indexes.ensure(TextIndexSpec("Chunk", "title"))                               // Neo4j TEXT index

persistenceManager.constraints.ensure(UniquenessConstraintSpec("ChatSession", "sessionId"))
persistenceManager.constraints.ensure(UniquenessConstraintSpec("Membership", listOf("tenantId", "userId")))
```

Verified surface (v11 src):

- `IndexManager`: `ensure(spec): EnsureResult`, `ensureVector(label, property, dimensions,
  similarity = SimilarityFunction.COSINE, name = null, hnswM = null, hnswEfConstruction = null,
  engineOptions = emptyList())`, `ensureRange(label, vararg properties)`, `find(spec): SchemaItemInfo?`,
  `list()`, `recorded()` (list plus kept aliases), `drop(spec): Boolean`, `recreate(spec):
  EnsureResult.Recreated`.
- `ConstraintManager`: `ensure(spec, violationSampleSize = 10, replaceBlockingIndex = false)`,
  `ensureUnique(label, vararg properties)`, `find`, `list`, `drop(spec): Boolean`, `recreate(spec,
  violationSampleSize, replaceBlockingIndex)`.

`ensure` returns an `EnsureResult`:

| Result | Meaning |
|--------|---------|
| `Created` | Nothing existed and the item was created (on Oracle a partial item — range index without its label index — was completed) |
| `AlreadyMatching` | A matching item exists; nothing changed. On Oracle, Postgres and SQLite also one made in another form (older/newer version or another library), kept and used as it is, with a WARN |
| `Drift` | An item exists with a different shape (e.g. vector dimensions changed), or on Oracle/Postgres/SQLite another object stands under Drivine's name. Nothing changed — call `recreate(spec)` (destructive) |
| `Violation` | Constraint only: existing data violates it, with a bounded sample (`violationSampleSize`) of conflicting values naming the nodes (`elementId`, `@NodeId` on fragments). A refusal the data does not bear out is thrown, not reported |
| `BlockedByIndex` | Constraint only: a plain range index over the same label+properties is in the way (Neo4j alone, since its constraint brings its own index). Drop the index or ensure with `replaceBlockingIndex = true` (`drivine.schema.replace-blocking-index=true`) |
| `Recreated` | From an explicit `recreate`. On Oracle/Postgres/SQLite a uniqueness constraint is built anew beside its old index, which is dropped only once the new one is built |

`recreate` on an item whose name is held by something that is **not an index** (e.g. a table) is
left in place and `IndexManager.recreate` throws a `DrivineException` (`indexes.recreate` case);
`constraints.recreate` returns `Drift`.

**`ensure` waits for its indexes to be built on Neo4j and FalkorDB.** Both build indexes in the
background: Neo4j is waited on with `db.awaitIndex` (`awaitIndexStatement` on the grammar), FalkorDB
is polled via `db.indexes()` until `OPERATIONAL` (`indexOperationsAreAsync`). The wait is at most
`drivine.schema.index-build-timeout` (default 60s). Called directly on `persistenceManager.indexes`,
a failed or unfinished build is thrown as a `DrivineException` naming the index and giving the
engine's reason; under `SchemaManager` it follows `drivine.schema.mode` (`FAIL_FAST` fails the
owner after its other items, `WARN` logs `BUILD FAILED` / `STILL BUILDING` and goes on).

**A TEXT index is Neo4j's.** `TextIndexSpec` / `@TextIndex` makes `CREATE TEXT INDEX … FOR (n:Label)
ON (n.prop)`, serving `CONTAINS`, `STARTS WITH`, `ENDS WITH` on one string property. It is its own
kind (`SchemaItemKind.TEXT_INDEX`), coexisting with a full-text index on the same property. No other
engine has one: there `ensure`, `recreate`, `find` and `drop` throw a `DrivineException` before
anything runs. Mind the names: Memgraph's `TEXT INDEX` is a **full-text** index, declared with
`FullTextIndexSpec` / `@FullTextIndex`.

Drift is only ever reported for what introspection can **see**: a null on the observed side means
"unobservable", not "mismatch" (the `matchesShape` rule; it covers the full-text `analyzer`, pinned
HNSW values, similarity).

## Specs

The spec types (`VectorIndexSpec`, `RangeIndexSpec`, `FullTextIndexSpec`, `TextIndexSpec`,
`UniquenessConstraintSpec`, `SchemaItemInfo`, `EnsureResult`, `SimilarityFunction`,
`EngineVectorOptions`) are declared in the shared compiler artifact
`org.drivine:drivine-cypher-compiler-jvm` and re-exported in package `org.drivine.schema` — they
are drivine4j's public API surface (build.gradle:114–116). Constructor shapes verified from src
call sites and docs:

```kotlin
VectorIndexSpec(label, property, dimensions,
                similarity = SimilarityFunction.COSINE,   // COSINE | EUCLIDEAN
                name = null,
                hnswM = null, hnswEfConstruction = null,  // Int?, pinned physical shape
                engineOptions = emptyList())              // List<EngineVectorOptions>
RangeIndexSpec(label, properties /* single String or List; also ignoreCase */)
FullTextIndexSpec(label, properties /* single String or List */, name = null, analyzer = null)
TextIndexSpec(label, property)                            // Neo4j only
UniquenessConstraintSpec(label, properties /* single String or List */, name = null)
```

`SimilarityFunction` has `COSINE` and `EUCLIDEAN`. Engine-specific vector tuning goes in
`engineOptions`: `Neo4jVectorOptions(quantizationEnabled = …)` and `FalkorDbVectorOptions(efRuntime = …)`
are the shipped ones (param names per docs 10 / 0.0.79; the classes live in the external compiler
artifact). Each grammar reads only its own engine's options; options addressed elsewhere are ignored
**without warning**, so one catalog serves a mixed deployment. Where an engine option duplicates a
portable one (`hnswM`), the engine value wins on that engine and the portable value applies
everywhere else.

`@RangeIndex(ignoreCase = true)` (and the spec's `ignoreCase`) builds the index over the lowercased
copy a `@CaseInsensitive` field keeps, and `ensure` fills the copy in first. Cypher you send
yourself does not get the copy for free — set it in the same statement or `recreate` afterwards.

## Declarative: SchemaCatalog

```kotlin
@Bean
fun propositionSchema(embeddingService: EmbeddingService) = SchemaCatalog.of(
    VectorIndexSpec("Proposition", "embedding", embeddingService.dimensions),
    RangeIndexSpec("Proposition", "contextId"),
    UniquenessConstraintSpec("Proposition", "id"),
)
```

Registering a `SchemaCatalog` bean makes Drivine ensure everything on startup — indexes before
constraints. Multiple catalog beans merge; identical declarations deduplicate; conflicting
declarations for the same (kind, label, properties) fail startup.

Targeting, per catalog (all verified on `SchemaCatalog`):

```kotlin
SchemaCatalog.of(...)                        // every schema-capable registered database (default)
SchemaCatalog.of(...).forDefaultDatabase()   // only the first-registered datasource
SchemaCatalog.of(...).forDatabase("users")   // one named datasource
SchemaCatalog.of(...).forDatabases("a", "b") // a specific set
SchemaCatalog.of(...).forAllDatabases()      // the explicit default
```

The default is a lenient **broadcast** that skips schema-incapable engines (Neptune, openCypher) and
SQL datasources whose graph name can't name tables, with a warning. An explicitly **named** target is
strict — unknown or incapable fails startup with a `DrivineException`. Targeting is
replace/last-wins, not additive: use one `forDatabases("a", "b")` for several names.

## Declarative: Annotations on Fragments

```kotlin
@NodeFragment(labels = ["Proposition"])
data class PropositionNode(
    @NodeId @RangeIndex @Unique val id: String,
    @RangeIndex val contextId: String,
    @FullTextIndex val body: String,          // single-property full-text
    @TextIndex val title: String,             // Neo4j TEXT index
    @VectorIndex(similarity = SimilarityFunction.COSINE, hnswM = 32, hnswEfConstruction = 200)
    val embedding: List<Float>?,
)

@NodeFragment(labels = ["Message"])
@RangeIndex(properties = ["sessionId", "createdAt"])       // class-level composite
@FullTextIndex(properties = ["subject", "body"])           // class-level multi-property full-text
data class MessageNode(/* ... */)
```

Verified annotation attributes:

- `@VectorIndex(similarity = COSINE, name = "", hnswM = 0, hnswEfConstruction = 0)` — no
  dimensions: they come from the embedding model at runtime via a `VectorDimensionProvider`. Any
  `hnswM`/`hnswEfConstruction` `< 1` (the default `0`) means "engine default".
- `@FullTextIndex(properties = [], name = "", analyzer = "")` — property-level single or class-level
  `@Repeatable` multi; `analyzer` is emitted and drift-checked on Neo4j only.
- `@RangeIndex(…, ignoreCase = false)`, `@Unique`, `@TextIndex` — property-level single, class-level
  composite; empty `name` derives one from label and properties.

Scan into a catalog — vector dimensions come from your model at runtime:

```kotlin
@Bean
fun schema(embeddingService: EmbeddingService) = SchemaCatalog.fromFragments(
    VectorDimensionProvider { _, _ -> embeddingService.dimensions },
    PropositionNode::class,
)
```

`VectorDimensionProvider` is a `fun interface` with `dimensionsFor(label, property): Int` and a
`VectorDimensionProvider.fixed(dimensions)` helper. Java forms work
(`SchemaCatalog.fromFragments(JavaNode.class)`).

**A fragment's `@NodeId` gets a range index** unless a declared item serves it (each save and load
by id finds the node by the `@NodeId` property; without an index a store reads every node of the
label). Suppress per fragment with `@NodeFragment(labels = [...], nodeIdIndex = false)`, per catalog
with `SchemaCatalog.fromFragments(...).withoutNodeIdIndexes()`, or globally with
`drivine.schema.index-node-ids: false`. A `@NodeId` no index serves is warned of at WARN.

**With Spring Boot, fragments are scanned for you**: the starter reads the schema of every
`@NodeFragment` class under the `@SpringBootApplication` packages (or `drivine.schema.scan-packages`)
and gives it to the `SchemaManager` beside your catalog beans. A fragment with a `@VectorIndex` is
read with your `VectorDimensionProvider` bean; with none (or several, none primary) it is passed
over, said at INFO. Scanning never fails startup: conflicting fragments are passed over at WARN.
Set `drivine.schema.scan-fragments: false` to manage schema through catalog beans alone.

## SchemaManager, Runtime Schema, Versioning, Configuration

Catalogs are applied by a `SchemaManager` bean, enforced once on startup; it is injectable for
runtime schema changes:

```kotlin
@Component
class Reindexer(private val schema: SchemaManager) {
    fun afterBulkLoad() = schema.enforce()        // idempotent; enforce() / enforce(name)
    fun afterReembed() = schema.recreateAll()     // destructive; recreateAll() / recreateAll(name)
}
```

The manager reads the catalog beans **once**, when built; a later bean is not seen. With nothing to
apply it says so at INFO, so a missing index traces to a catalog that never arrived.

Schema known only at runtime (dimensions from a late-arriving model, per-tenant labels):
`schema.ensure("dice", VectorIndexSpec(...))` or `schema.ensure(owner, vararg specs)` /
`schema.ensure(catalog)` (a runtime catalog can target databases:
`SchemaCatalog.of(spec).named("dice").forDatabase("users")`, but cannot carry a version). Items join
the owner's inventory (recorded in its `_DrivineSchema` marker, marked runtime-ensured), follow the
same policy, and are applied by later `enforce`. `schema.remove("dice", spec)` takes items back:
forgotten, dropped from the store unless another owner or startup catalog declares it (then left in
place with a warning).

**Version-triggered rebuild.** Drift detection only catches what introspection sees; swapping an
embedding model of the **same** dimensions leaves stale vectors. Tag a catalog:
`SchemaCatalog.of(...).withVersion(embeddingService.modelId)` — a changed token drops and recreates
that catalog's items once; the token lives in a reserved `_DrivineSchema` marker node. **Recreating
a vector index rebuilds it from the stored embedding properties — it does not re-embed.** Re-embed
first, then `enforce()`/`recreateAll()` for the structural half.

**Neo4j schema DDL on the SQL stores.** Postgres, Oracle and SQLite accept Neo4j's schema DDL given
as Cypher statements to a `PersistenceManager` (an APOC export replays as-is): `CREATE [RANGE] INDEX`,
`CREATE CONSTRAINT … IS UNIQUE`, `CREATE FULLTEXT INDEX`, `CREATE VECTOR INDEX` (mapped to the spec
API with the same names and expressions), `CREATE TEXT INDEX` (refused on SQL stores), `DROP INDEX` /
`DROP CONSTRAINT`, `db.awaitIndex(es)`. DDL is refused inside an open transaction; run it outside.
What DDL creates is recorded under a `ddl` owner of its own, never an application's.

```yaml
drivine:
  schema:
    enabled: true                # gates only the startup run; the bean still works at runtime
    mode: FAIL_FAST              # SchemaMode: FAIL_FAST (default) | WARN
    recreate-on-drift: false     # destructive
    recreate-on-startup: false   # destructive
    violation-sample-size: 10
    replace-blocking-index: false # drop a plain index in the way of a uniqueness constraint (Neo4j)
    index-build-timeout: 60s     # SchemaManager's wait for Neo4j/FalkorDB background builds
    scan-fragments: true
    scan-packages: []
    index-node-ids: true
  query:
    index-advice: FAIL           # WARN (default) | OFF — see keyset section
```

Without Spring, the build timeout is `SchemaManager`'s last constructor argument:
`SchemaManager(factory, registry, catalogs, policy, Duration.ofMinutes(5))`.

## Capability Flags

`SchemaGrammar` (one per engine; SQL stores have their own internal grammars) carries the divergence
flags the managers branch on — all verified in src:

- `supportsIfNotExists` — Neo4j true; Memgraph, FalkorDB, Unsupported false.
- `supportsNamedItems` — Neo4j, Memgraph true; FalkorDB false (names ignored, `SchemaItemInfo.name`
  null).
- `constraintsRequireBackingIndex`, `constraintCreationIsAsync`, `indexOperationsAreAsync` — default
  false; **`FalkorDbSchemaGrammar` sets all three true**. Its uniqueness constraints are not Cypher
  at all: a Redis command `GRAPH.CONSTRAINT` at driver level, auto-creating the backing index and
  polling the asynchronous build; a build FalkorDB marks `FAILED` is dropped and rebuilt.
- `awaitIndexStatement` / `indexStateStatement` / `isBuildTimeout` — Neo4j's `db.awaitIndex` wait;
  null on Memgraph and the SQL stores (DDL returns the index built) and on FalkorDB (polled via
  `indexOperationsAreAsync` instead).
- `supportsTextIndex` — Neo4j only.

`CypherGrammar` (the query side) carries the search/ordering flags:

- `supportsVectorSearch` / `supportsFullTextSearch` — default false; Neo4j5Grammar,
  FalkorDbCypherGrammar, MemgraphGrammar true. **Neo4j4Grammar overrides neither — vector and
  full-text search on Neo4j 4 throw.** The default `vectorSearchHead` / `fullTextSearchHead` throw
  `UnsupportedOperationException`.
- `supportsIndexBackedOrdering` / `indexesExcludeNulls` — default false; true only on Neo4j 4 and
  5 grammars, and `SqlBackend` (Oracle/Postgres/SQLite) is false. These gate the keyset `IS NOT NULL`
  conjuncts and index advice (see below).
- `vectorPropertyLiteral` / `vectorExpression` / `wrapsVectorLiteral` — the write-side vector hook:
  default plain `$param` bind; `FalkorDbCypherGrammar` wraps in `vecf32(...)` (see save format).

## Vector Search: loadNearest

Works on a `@GraphView` (searches the **root** fragment's embedding, returns the projected view) and
on a bare `@NodeFragment` (searches and returns the nodes). Verified signatures on
`GraphObjectOperations`:

```kotlin
fun <T : Any> loadNearest(graphClass: Class<T>, vector: List<Float>, topK: Int,
    threshold: Double? = null, searchK: Int? = null, partitionLabel: String? = null): List<Scored<T>>
// + property-disambiguated overload: loadNearest(graphClass, property: String?, vector, ...)
// + filtered overload (vector mirror of filtered loadMatching, 0.0.71):
fun <T : Any, Q : Any> loadNearest(graphClass: Class<T>, queryObject: Q, vector: List<Float>, topK: Int,
    threshold: Double? = null, searchK: Int? = null, partitionLabel: String? = null,
    spec: GraphQuerySpec<Q>.() -> Unit): List<Scored<T>>
```

Each hit is `Scored<T>(value, score)` (`org.drivine.manager`), score normalized to **similarity,
higher = more similar** on every store — `(1 + cos) / 2` for cosine, `1 / (1 + d²)` for Euclidean —
so ordering and `threshold` mean the same thing regardless of engine.

**`topK` is the index's `k`, not a guaranteed result count.** The view's required-relationship
filters (post-projection `IS NOT NULL`), `threshold`, and a root's labels beyond the first are applied
**after** the kNN, so the result may contain fewer than `topK` rows; raise `topK`. A single-label
fragment search has no such filter and returns the full top K minus any `threshold` cut. The
embedding property is inferred from `@VectorIndex` on the searched fragment; pass `property` only to
disambiguate several embeddings on one node.

**Filtered search (0.0.71):** the filtered overload accepts both `@GraphView` and bare
`@NodeFragment` — the exact mirror of filtered `loadMatching`. On a fragment, `where { }` predicates
render against the matched node (alias `n`) after the vector `CALL`; on a view they filter projected
values (`query.proposition.contextId eq …`, relationship quantifiers `mentions.any { … }`).

**`searchK` — widening the beam without widening the result.** `k` is the HNSW search beam width,
not merely a row count (in Lucene-backed HNSW the result queue *is* the candidate queue, so
`ef_search == k`; upstream measured a vector at true global rank 3 that no `k ≤ 100` returned and
that came back at rank 3 at `k = 200`). `searchK` is what the index is asked for; `topK` becomes a
`LIMIT` applied **after** the filter:

```kotlin
graphObjectManager.loadNearest<PropositionView>(dsl, queryVector, topK = 40, searchK = 200) {
    where { proposition.contextId eq ctx }
}
```

- `searchK < topK` throws (`IllegalArgumentException` — "searchK widens the index search and topK
  trims the surviving rows"). Omit `searchK` and the emitted query is byte-identical to an untuned
  search.
- On **Neo4j**, over-fetching re-ranks the beam by **exact** similarity (the index's yielded score
  can be computed against quantized vectors — a quantizing index reported 0.7998811 where exact
  normalized cosine is 0.8). Consequence: a `threshold` of exactly a round number can flip around
  ±1e-4 between tuned and untuned calls. FalkorDB and Memgraph over-fetch without re-ranking.
- A short result is reported at DEBUG on `org.drivine.manager.GraphObjectManager` (deliberately not
  WARN — views routinely return fewer than `topK`).
- No adaptive top-up, no automatic over-fetch multiplier, no exact-scan fallback: the knob is
  explicit; the policy is yours.

**`partitionLabel` — per-partition indexes** (tenant/corpus): name the partition's label on the
read; the ANN search runs **inside** the partition, pre-filtered by construction. Nodes carry both
labels (`:Proposition:Corpus_abc`), stored once and indexed in both. Create the partition's index
with the ordinary imperative API (`indexes.ensure(VectorIndexSpec("Corpus_abc", "embedding", 1536))`)
— a schema operation, so do it at ingest, not per request (Neo4j refuses schema DDL in an open data
transaction). Three properties: targeting changes only which index is located (projection is
byte-identical); the label is a **bound parameter**, and the index name re-derives as
`"${label}_${property}_vector"` (so a fragment whose `@VectorIndex` pins an explicit `name` cannot
be partitioned — it throws); each yielded node is checked for **every one of the fragment's labels**
and non-members dropped. Cross-partition search is not supported — one call per partition, merged
yourself.

**HNSW tuning.** Portable pins go on the annotation (`hnswM`, `hnswEfConstruction`; `< 1` = engine
default); engine-specific options (`Neo4jVectorOptions(quantizationEnabled = …)`,
`FalkorDbVectorOptions(efRuntime = …)`) go in a hand-written catalog spec's `engineOptions`. A
fragment's `@VectorIndex` must stay in place even when tuned in a catalog — `VectorIndexResolver`
resolves queries from the annotation, and FalkorDB writes only annotated fields as vectors; the two
declarations meet in `SchemaCatalog.deduplicate` (must agree on everything portable; the declaration
carrying engine options wins whole; two engine-option-pinned declarations conflict). An index both
queried and tuned is necessarily declared twice. **Unpinned is never drift; a pinned value the
engine contradicts is drift** (`ensure` reports, changes nothing; closing needs `recreate()`). The
effective config is logged after every create. A portable pin an engine cannot express (Memgraph) is
reported via `SchemaGrammar.unsupportedVectorTuning`, not dropped silently. FalkorDB silently accepts
unknown `OPTIONS` keys, so its pinned values are verified by readback, not by a successful CREATE.

**Save format (vecf32).** On FalkorDB a vector index only indexes a property stored as the native
`Vectorf32` type; a plain array is silently accepted and silently left out of the index. Since 0.0.61
the manager writes `@VectorIndex` properties through `CypherGrammar.vectorPropertyLiteral`:
FalkorDB emits `SET n.embedding = vecf32($embedding)` (null embeddings are **never** wrapped —
`vecf32(null)` is invalid — and clear the property); Neo4j and Memgraph keep the plain bind. A
`saveAll` UNWIND batch cannot wrap one property, so vector-bearing roots fall back to per-item saves
on FalkorDB only. `vecf32`-stored properties read back as plain lists.

**`loadNearestAmong`** — for each of a set of `ids`, its `topK` nearest **among the same ids**, in
one store-native statement: `loadNearestAmong(graphClass, ids, topK, threshold, property, searchK)`
returns `Map<String, List<Scored<String>>>` (id → scored neighbour ids, never itself). With no
`searchK` every pair is measured exactly (cost grows with the square of the set); with one, each id
asks the index and the set filter applies to the beam. The `neighbours = AmongNeighbours.AFTER`
overload keeps each pair once (throws `UnsupportedOperationException` where the engine cannot do
so; `AmongNeighbours.ALL` is the base call).

## Full-Text Search: loadMatching

The full-text mirror of `loadNearest`: resolves the model's `@FullTextIndex`, runs the engine's
full-text `CALL`, returns scored, typed, `[0,1]`-normalized results — no consumer Cypher, polymorphic
dispatch included. Verified signatures:

```kotlin
fun <T : Any> loadMatching(graphClass: Class<T>, query: String, topK: Int, threshold: Double = 0.0): List<Scored<T>>
// + property variant: loadMatching(graphClass, property: String?, query, topK, threshold)
// + filtered (view or fragment): loadMatching(graphClass, queryObject, query, topK, threshold, spec)
```

- `threshold` defaults to **`0.0`** (keep everything) — full-text scores are already normalized.
  Normalization: each hit divided by the batch max, top hit always `1.0`, with a `max > 0` guard
  (FalkorDB can yield `0/0 = NaN`) applied on all engines.
- `topK` is a trailing `LIMIT` (the full-text `CALL` takes no `k`). On Neo4j, FalkorDB and Memgraph
  it also bounds the hits the index yields: `topK`, or `topK ×
  org.drivine.query.FullTextSearchLimits.FILTERED_OVER_FETCH` when a required relationship, a root
  label beyond the first, or a caller `where { }` filters them — a predicate passing fewer than one
  hit in that many of the best can return fewer than `topK` while the index holds more that pass.
  Memgraph's index is asked for no more than 1,000,000 hits however large `topK` is.
- The `query` string passes through to the engine's full-text language (Lucene on Neo4j:
  `AND`/`OR`/`"phrase"`/`field:term`; RediSearch on FalkorDB; Tantivy on Memgraph) and is **not
  escaped** — wrap or escape raw user input yourself. The analyzer is baked into the index at
  index time (`@FullTextIndex(analyzer = …)`); search procedures take no query-time analyzer.
- Index name derivation matches `FullTextIndexSpec.defaultName()`
  (`${label}_${props joined by _}_fulltext`): Neo4j and Memgraph address the index **by name**
  (`db.index.fulltext.queryNodes(name, query)` / `text_search.search_all(name, query)`), FalkorDB
  **by label** (`db.idx.fulltext.queryNodes(label, query)`, unnamed indexes). On Neo4j and Memgraph,
  if you bind a name yourself, pass an explicit `name` on spec/annotation.
- Filtered form: same rules as filtered `loadNearest`. On a sealed fragment base, a subtype-only
  property needs the explicit class+DSL form. The generated filtered extension is emitted **only**
  for `@FullTextIndex`-bearing views/fragments (the `@VectorIndex`-bearing gate for `loadNearest`).
  Java fluent form: `query(gom, ChunkNode.class).filterWith(ChunkNodeQueryDsl.class).where(...).match("graph databases", 20)`
  (`match(query, topK)` / `match(query, topK, threshold)`).
- Neo4j full-text indexes populate asynchronously — `CALL db.awaitIndexes()` after seeding, before
  searching (Drivine's `ensure` waits).
- **Oracle has no query language to pass through**: Drivine reads the plain core of Lucene syntax
  itself — words, a `"phrase"`, `+must`, `-not`/`NOT`, `AND`, a `prefix*`, `field:word`; anything
  else reads as text, and a query with no word to look for is refused with `IllegalArgumentException`.

## Keyset Pagination: seek

`limit(n)` / `skip(n)` push a row bound into the generated Cypher after `ORDER BY`. For large or
mutating result sets prefer `seek` — a typed keyset cursor that Drivine expands into the
lexicographic continuation predicate:

```kotlin
@NodeFragment(labels = ["Session"])
@RangeIndex(properties = ["lastActivityAt", "sessionId"])   // mirrors the cursor
data class SessionNode(@NodeId val sessionId: String, val lastActivityAt: Instant)

graphObjectManager.loadAll<SessionView> {
    orderBy { session.lastActivityAt.desc(); session.sessionId.desc() }
    seek {
        session.lastActivityAt after cursor.lastActivityAt
        session.sessionId after cursor.sessionId
    }
    limit(pageSize)
}
```

`seek` is verified on `GraphQuerySpec`: `PropertyReference.after(value)` (infix), one `seek` per
query, at least one value, **mutually exclusive with `skip`**, and only on the `loadAll` family —
`count`, `deleteAll`, `loadNearest`, `loadMatching` reject it rather than silently returning an
unpaginated result. Java: `.seek(q -> List.of(...))` with `PropertyReference.after(value)`.

**The contract: the index mirrors the cursor** — a range index over **exactly** the ordered
properties, in the same order, and the page must end on a unique key (normally the root `@NodeId`)
so ties can neither be skipped nor duplicated. Sort keys and cursor values must be non-null in the
data. Partial coverage is **worse than none**: a Neo4j index excludes nodes lacking the property, so
the planner refuses a composite index unless the query provably excludes those same nodes — which is
why Drivine emits `IS NOT NULL` on every cursor key (only where `indexesExcludeNulls` — Neo4j; on
Memgraph the conjuncts cost it the range bound, ~2× pessimisation, and are not emitted). Measured
(Neo4j 25, 200k nodes, 20-row page): mirroring index **27** database accesses; leading property only
200,020; none 500,010.

**Engine differences.** Memgraph and FalkorDB cannot satisfy an `ORDER BY` from an index — both
place a blocking sort between scan and limit (measured even for one indexed property and no
predicate), so keyset there costs O(remaining) not O(page), and no index changes that. Drivine
neither emits the `IS NOT NULL` conjuncts nor gives index advice there. `seek` is still preferable to
`skip` on those engines for **stability** under concurrent writes — pages don't shift — just not for
cost. Oracle, Postgres and SQLite are the same (`SqlBackend.supportsIndexBackedOrdering = false`):
ordered and keyset loads are not served by a range index and get no index advice.

**Index advice.** Any root-level `orderBy`, with or without `seek`, is checked against the database's
indexes and reported when nothing mirrors it — but only where `supportsIndexBackedOrdering` (Neo4j
4/5); elsewhere there is no index worth recommending. Ordering without an index is *correct*, just
unindexed, so this is advice, not validation:

```yaml
drivine:
  query:
    index-advice: FAIL      # WARN (default) | OFF
```

- `IndexAdvicePolicy` (`org.drivine.query.dsl`): `OFF`, `WARN` (default; logs once per distinct
  label/property combination), `FAIL` (development and CI). Per-manager override:
  `graphObjectManager.indexAdvice = IndexAdvicePolicy.FAIL`; `GraphObjectManagerFactory` carries the
  policy to every manager it creates.
- False positives are suppressed where provable: a top-level `where` equality pinning a unique
  property (`@NodeId`, or a single-property uniqueness constraint the database holds) selects at most
  one root, so its ordering is advised never. Equalities inside `anyOf` deliberately do not pin.
- Introspection failure degrades to silence. The index list is cached per manager — an application
  ensuring indexes lazily after the first ordered query sees a stale cache; construct the manager
  after schema setup, or use `OFF`.

## Engine Support Matrix

Verified from src grammars/backends + docs 09/10 (not the old 4-engine table):

| | Neo4j 5 | Neo4j 4 | Memgraph | FalkorDB | Neptune / openCypher | Oracle | Postgres | SQLite |
|---|---|---|---|---|---|---|---|---|
| Schema management | ✅ | ✅ | ✅ | ✅ | ❌ throws | ✅ | ✅ | ✅ |
| Vector schema DDL | `CREATE VECTOR INDEX` | — (Neo4j 5 syntax; server lacks it) | `WITH CONFIG {…}` | `OPTIONS {…}`, unnamed | ❌ | embeddings table + neighbour-partition index | pgvector HNSW partial index | recorded, **nothing made** |
| `loadNearest` | ✅ `db.index.vector.queryNodes(name, k, vec)` | ❌ throws | ✅ `vector_search.search(name, k, vec)` | ✅ `db.idx.vector.queryNodes(label, prop, k, vecf32(vec))` | ❌ throws | ✅ approximate via index; **exact scan** when none/other size | ✅ pgvector via index; exact scan when none/other size | ✅ always exact scan (no index) |
| Full-text schema DDL | `CREATE FULLTEXT INDEX` + analyzer | ✅ (DDL works; Drivine's `loadMatching` still throws — see below) | `CREATE TEXT INDEX` | per-property Redis calls, unnamed | ❌ | text table + Oracle Text (optional; recorded either way) | pg_trgm GIN | recorded, nothing made |
| `loadMatching` | ✅ Lucene, by index name | ❌ throws | ✅ `text_search.search_all` (GA), by name | ✅ RediSearch, by label | ❌ throws | ✅ Drivine parses Lucene core; BM25 (Oracle Text or scan) | ✅ BM25 | ✅ BM25 scan |
| Keyset via index (`seek` O(page)) | ✅ `NodeIndexSeek → Limit` | ✅ | ❌ blocking sort, O(remaining) | ❌ blocking sort, O(remaining) | ❌ | ❌ | ❌ | ❌ |
| Index advice | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| TEXT index (`TextIndexSpec`) | ✅ | ✅ | ❌ (its "TEXT INDEX" is full-text) | ❌ | ❌ | ❌ | ❌ | ❌ |

Score normalization (`Scored.score`, higher = closer) holds on **all six implementing stores**
(`Scored` KDoc names Neo4j, FalkorDB, Memgraph, Postgres, Oracle, SQLite). Oracle/Postgres/SQLite
record every item in a `<graph>_schema` table with a "form" token, so items made by another version
or library are kept and used (with a WARN) rather than recreated; a hand-dropped index is made again
by the next `ensure`. Uniqueness recreates build the new index beside the old and swap, so data the
constraint refuses never leaves the label unconstrained.

## Pitfalls

| Pitfall | Reality |
|---|---|
| Expecting exactly `topK` vector rows | `topK` is the index `k`; required relationships, extra root labels and `threshold` filter **after** the kNN. Raise `topK`, or `searchK` + `where`, or partition |
| Tuning recall with a huge `topK` | `k` is the beam width, but the *filter* thins it: raise `searchK` (beam) and keep `topK` (post-filter LIMIT). `searchK < topK` throws |
| Trusting vector scores near a round threshold | A quantizing Neo4j index scores approximately (0.7998811 vs 0.8); with `searchK` the score is exact. Nodes within ~1e-4 of `threshold` flip between tuned/untuned calls |
| Saving embeddings then finding them unsearchable on FalkorDB | Only native `Vectorf32` indexes; the manager wraps since 0.0.61 — never hand-write the property, and never expect `saveAll` batching to wrap |
| Re-embedding after a model swap then `recreateAll()` | Recreate rebuilds the index from **stored** properties; it does not re-embed. Re-embed first |
| Vector search on Neo4j 4 | `Neo4j4Grammar` sets neither `supportsVectorSearch` nor `supportsFullTextSearch` — both throw |
| Memgraph/FalkorDB full-text `TEXT INDEX` vs `@TextIndex` | Memgraph's TEXT INDEX *is* full-text (`FullTextIndexSpec`); `TextIndexSpec` is Neo4j-only and throws elsewhere |
| Expecting vector/full-text indexes on SQLite | Recorded, **nothing made**; `loadNearest`/`loadMatching` scan and are exact (BM25 for full-text) |
| Expecting index-backed keyset on non-Neo4j | Only Neo4j plans `NodeIndexSeek → Limit`; everywhere else blocking sort. `seek` still buys stability |
| Partially covering the cursor | Worse than no index (extra `IS NOT NULL` cost without planner use). Mirror exactly, end on a unique key |
| Raw user input into `loadMatching` | Not escaped; wrap or escape before calling |
| Dropping then immediately `ensure`ing on FalkorDB | `indexOperationsAreAsync` — the manager polls until gone/`OPERATIONAL`; a FalkorDB index still building answers queries with only part of the rows |
| DDL inside a transaction | Schema operations always run auto-commit; Neo4j DDL statements given to a `PersistenceManager` are refused inside an open transaction |
| Lazily ensured indexes vs index advice | The advisor caches the index list per manager; schema made after the first ordered query is invisible to it |
| Matching `PersistenceManager.type` for capabilities | Gate on `supportsSchemaManagement` (schema) / grammar flags; unknown engines must fail loudly, not be pattern-matched |

## See Also

- [SKILL.md](../SKILL.md) — version pinning, requirements, API choice
- [PersistenceManager reference](persistence-manager.md) — `indexes`/`constraints` host, `supportsSchemaManagement`, capability flags
- [ObjectManager reference](object-manager.md) — the operations interface, DSL, `Scored`
- [Multi-database reference](multi-db.md) — engines, dialects, connection properties