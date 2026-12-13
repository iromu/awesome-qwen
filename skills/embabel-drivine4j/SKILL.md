---
name: embabel-drivine4j
description: >-
  Build type-safe graph database clients with Drivine4j 11.0.0 for Neo4j, FalkorDB,
  Amazon Neptune, Memgraph, Oracle, Postgres, SQLite and the in-process EMBABEL Cypher
  engine. Use when wiring a DataSourceMap or ConnectionProperties, choosing between the
  low-level PersistenceManager (manual Cypher, compiled to SQL on SQL stores) and the
  high-level StatelessGraphObjectManager (annotated @NodeFragment / @GraphView models with
  a KSP type-safe DSL, @NodeStamp optimistic locking), querying with loadAll, loadNearest,
  loadMatching or seek, managing vector / full-text / range / unique schema with
  SchemaCatalog, SchemaManager and indexes.ensure, or configuring
  drivine4j-spring-boot-starter, drivine4j-codegen (KSP) or drivine4j-codegen-java (APT).
  Also trigger on mentions of Drivine4j, org.drivine, Cypher in Java or Kotlin, graph
  database client, DatabaseType, SQL/PGQ, pgvector, HNSW vector index, full-text index, or
  keyset pagination.
metadata:
  author: "Iván Rodríguez Murillo <wantez@gmail.com>"
  version: 11.0.0
  category: development
  tags: [kotlin, java, graph-database, neo4j, cypher, drivine4j, embabel, sqlite]
---

# Drivine4j -- Type-Safe Graph Database Client

Drivine4j is the graph database client for [Embabel](https://hub.embabel.com), agentic AI on
the JVM. It speaks Cypher to **Neo4j**, **FalkorDB**, **Amazon Neptune**, **Memgraph**,
**Oracle** (SQL/PGQ), **Postgres** (with pgvector), **SQLite** (a file, no server) and the
in-process **EMBABEL** engine from one codebase. The low-level **PersistenceManager**
(manual Cypher) and the high-level **StatelessGraphObjectManager** (annotation-generated)
are the two styles; both sit on the same connection layer: `DataSourceMap` ->
`ConnectionProperties` -> `DatabaseRegistry` -> `ConnectionProvider`.

## Instructions

1. Read "Pin the Version" first — the API surface changed across the 11.x line.
2. Confirm "Requirements" / "Installation", then pick the API in "Choose Your API"; use the
   exact code names from "Search & Pagination" — don't paraphrase method names.
3. Model schema via "Schema Management"; cross-check "Pitfalls" and "When NOT to Use";
   deeper material lives under "Reference Files".

## Pin the Version -- Read This First

```kotlin
dependencies {
    implementation("org.drivine:drivine4j:11.0.0")
}
```

- Pin **`11.0.0`** (tag `v11.0.0`, commit `02d495a`). Git tags exist (`v0.5.0` … `v11.0.0`);
  the old "no tags, main only" claim is stale.
- **Maven Central is the publication oracle** — every module is published at `11.0.0` (all
  eight `org.drivine` artifacts; the module matrix is in `references/java-and-codegen.md`).
  Repo comments still lag: `settings.gradle` calls `drivine4j-cli` "not published yet";
  Central contradicts it. Check Central's metadata, not repo comments.
- Repo: `https://github.com/liberation-data/drivine4j` — the org is `liberation-data`;
  `embabel/drivine4j` does not exist (`DatabaseType.EMBABEL` is an engine name, not an org).
- `POSTGRES` is **fully implemented at v11** (as are `ORACLE` and `SQLITE`) — the old
  "forward-declared only" warning is dead.

## Requirements

| Need | Version | Why |
|------|---------|-----|
| Java | 21+ | toolchain pins 21 |
| Kotlin | **2.2.0+** for the object-manager DSL | generated DSL uses **context parameters** — compile with `-Xcontext-parameters` |
| Kotlin | any for `PersistenceManager` | no DSL generation |

## Installation

```kotlin
plugins {
    id("com.google.devtools.ksp") version "2.2.20-2.0.4"
    kotlin("jvm") version "2.2.0"
}

kotlin {
    compilerOptions {
        freeCompilerArgs.addAll("-Xcontext-parameters")   // required for the DSL
    }
}

dependencies {
    implementation("org.drivine:drivine4j:11.0.0")
    ksp("org.drivine:drivine4j-codegen:11.0.0")          // KSP processor, Kotlin sources
}
```

Artifacts (group `org.drivine`, all at `11.0.0`): `drivine4j` (core), `drivine4j-spring`,
`drivine4j-spring-boot-starter`, `drivine4j-coroutines`, `drivine4j-codegen` (KSP),
`drivine4j-codegen-java` (APT), `drivine4j-codegen-model` (support module, not hand-added) —
module matrix in `references/java-and-codegen.md`.

> `drivine4j-cli` is published at 11.0.0 but the docs carry no usage guide — coordinate only.

SQL-store JDBC drivers are **yours to add**: `com.oracle.database.jdbc:ojdbc11` (Oracle),
`org.postgresql:postgresql` (Postgres), `org.xerial:sqlite-jdbc` 3.53.2.0+ (SQLite). FalkorDB
under Boot needs **Jedis 8** pinned before the BOM (`ext['jedis.version'] = '8.0.1'` or a
`<jedis.version>` property) or start-up fails with `NoSuchMethodError`. See
`references/multi-db.md`.

## Configuration

```kotlin
@Configuration
@EnableDrivine
class AppConfig {
    @Bean
    fun dataSourceMap(): DataSourceMap = DataSourceMap(
        mapOf("neo" to ConnectionProperties(
            type = DatabaseType.NEO4J,
            host = "localhost",
            port = 7687,
            userName = "neo4j",
            password = "password",
            databaseName = "neo4j",
        ))
    )
}
```

Each `DataSourceMap` key is the datasource name you pass to the factories; `"default"`
resolves to the first-registered one. Without Spring, build one `Drivine` facade
(`drivine.persistenceManager("neo")`, `drivine.graphObjectManager("neo")`; `close()` ends
everything). YAML alternative: `@EnableDrivinePropertiesConfig` with
`database.datasources.<name>.{type, host, port, user-name, password, database-name}`.

Expose managers from the starter's `PersistenceManagerFactory` / `GraphObjectManagerFactory`:

```kotlin
@Bean
fun persistenceManager(factory: PersistenceManagerFactory): PersistenceManager = factory.get("default")

@Bean
fun graphObjectManager(factory: GraphObjectManagerFactory): StatelessGraphObjectManager = factory.stateless()
```

Inject by type — no qualifier; second datasource: `factory.get("users")` /
`factory.stateless("users")`. The starter registers **no per-datasource manager beans**, so
upstream's `@Qualifier("analytics")` form is unverified — the factory call is the verified path.

### DatabaseType -- the field most people get wrong

`ConnectionProperties.type` is **required**. Fields are `userName` / `databaseName` (capital
N) — never `username` / `database`. Current members:

| Member | Transport | `speaksCypher` | Notes |
|--------|-----------|----------------|-------|
| `NEO4J` | Bolt 7687 | yes | 4.x / 5.x (`CypherDialect`) |
| `FALKORDB` | Redis 6379 | yes | no multi-statement transactions; Jedis 8 |
| `NEPTUNE` | Bolt 8182 | yes | IAM SigV4 or NONE+tunnel; **no schema management** |
| `MEMGRAPH` | Bolt 7687 | yes | no `DELETE_ORPHAN` cascade; no APOC (use MAGE) |
| `ORACLE` | JDBC | **no** | 23.9+, SQL/PGQ; `databaseName` is the *service* |
| `POSTGRES` | JDBC | **no** | 14+, pgvector for vector search |
| `SQLITE` | JDBC file | **no** | 3.53.2+, one writer; `databaseName` is the file path |
| `EMBABEL` | none | yes | in-process engine; `buildableFromProperties = false` |

On the SQL stores (`POSTGRES`, `ORACLE`, `SQLITE`) plain Cypher strings are **compiled to SQL**
(since 0.9.0 a statement of no language is Cypher on every store); hand-written SQL must be
wrapped in `sqlStatement(...)`, or the datasource made SQL-default with
`defaultLanguage = QueryLanguage.SQL`.

`EMBABEL` is **not a server** — compiler, evaluator and store inside your process, no wire.
Properties cannot build it; supply your own `ConnectionProvider` (a Spring bean with the
starter, or `DatabaseRegistry.register`). The corpus documents only the seam — no
implementation is attested; don't promise one.

## Choose Your API

Use **PersistenceManager** for manual Cypher, migrations, graph algorithms, or an existing
Cypher codebase. Use **StatelessGraphObjectManager** for annotation-driven CRUD, the
type-safe DSL, `@NodeStamp` optimistic locking, cascade delete, vector/full-text search and
keyset pagination.

**The session-tracking `GraphObjectManager` is deprecated** (`factory.get()` marks it): its
dirty-tracking save wrote only what differed from an invisible session snapshot; the stateless
manager writes what you say. Migration: `factory.stateless()` — loads/queries/deletes
unchanged; dirty-tracked saves become `update(id) { }` or `save` with `Replace`;
`CascadeType.DELETE_ALL` has **no stateless equivalent**. Full save table and the pre-0.1.0
repair tools (`RelationshipDirectionRepair`, `PathRelationshipReport`) are in
`references/object-manager.md`.

### PersistenceManager quick start

```kotlin
@Component
class PersonRepository @Autowired constructor(
    val manager: PersistenceManager,          // by type; see the factory note above
) {
    @Transactional
    fun findByCity(city: String): List<Person> = manager.query(
        QuerySpecification
            .withStatement("MATCH (p:Person {city: $city}) RETURN properties(p)")
            .bind(mapOf("city" to city))
            .transform(Person::class.java)
    )
}
```

Surface: `query`, `getOne`, `maybeGetOne`, `optionalGetOne`, `execute`, `executeBatch`,
`queryBatch`, `queryResult`, `explain`, `plan`, `registerSubtype`, plus `database`, `type`,
`grammar`, `indexes`, `constraints`, `supportsSchemaManagement`, `atomicBatches`,
`storeIdentity`, `graphName` — all in `references/persistence-manager.md`.

**RETURN rule:** one map or one scalar per row, never several columns —
`RETURN { name: a.name, age: a.age } AS result`, or `RETURN properties(p)`.

### StatelessGraphObjectManager quick start

```kotlin
@NodeFragment(labels = ["Person"])
data class Person(
    @NodeId val uuid: String,
    val name: String,
    val bio: String?,
)

@GraphView
data class PersonCareer(
    @Root val person: Person,
    @GraphRelationship(type = "WORKS_FOR", direction = Direction.OUTGOING)
    val employmentHistory: List<WorkHistory>,
)
```

```kotlin
graphObjectManager.loadAll<PersonCareer>()
graphObjectManager.load<PersonCareer>(uuid)          // null when absent
graphObjectManager.count(PersonCareer::class.java)

graphObjectManager.loadAll<PersonCareer> {
    where { person.bio contains "Lead" }
    orderBy { person.name.asc() }
    limit(20)
}

// A save ADDS relationships and REMOVES none; naming fields with Replace makes them authoritative:
graphObjectManager.save(view, Replace(IssueView::assignedTo))
graphObjectManager.update<Person>(id) { it.copy(name = "Ada") }   // load, change, save only what differs
graphObjectManager.patch<SessionData>(id) { fields { ... }; where { ... } }   // conditional, one statement
```

- **`save` returns the object carrying the new `@NodeStamp` stamps** — use it; the input
  may be stale.
- **Cascade is a delete call argument**, not a save one: `delete(id, View::class.java,
  CascadeType.DELETE_ORPHAN)` / `DELETE_ALL` / `PRESERVE` / `NONE`. `DELETE_ALL` has **no
  stateless equivalent**; `DELETE_ORPHAN` is unavailable on Memgraph — on FalkorDB prefer
  `Replace(field, removedTargets = RemovedTargets.DELETE_UNREFERENCED)`.
- **`NullPolicy.IGNORE`** (default) is merge-patch — nulls leave data untouched; opt into
  `CLEAR` deliberately.
- Grouped reads: `graphObjectManager.groups.countBy(...)` / `groups.load<...> { }`.
  Runtime-typed relationships: `graphObjectManager.edges.relate/loadRelated/unrelate`.
- **Transactions**: `@Transactional` works with any propagation but `NESTED` (refused with
  Drivine everywhere — no savepoints); `Transactions` gives `transaction { }` blocks;
  coroutines use `transactionSuspending { }` (`drivine4j-coroutines`) — `launch`/`async`
  inside a block are refused with `IllegalTransactionStateException`. `@DrivineTransactional`
  is a bare marker in src — do not rely on Spring intercepting it.

## Search & Pagination (use the code names)

There is **no** `vectorSearch` or `fullTextSearch` in the API — the attested entry points:

| Feature | Call | Score type | Declaring annotation |
|---------|------|-----------|----------------------|
| Vector (ANN) | `graphObjectManager.loadNearest(...)` | `Scored<T>(value, score)` | `@VectorIndex` |
| Vector within an id set | `graphObjectManager.loadNearestAmong(...)` | `Scored<T>` | `@VectorIndex` |
| Full-text | `graphObjectManager.loadMatching(...)` | `Scored<T>` | `@FullTextIndex` |
| Keyset paging | `seek { ... }` in the DSL | -- | `@RangeIndex` mirroring the cursor |

```kotlin
val hits: List<Scored<PropositionView>> =
    graphObjectManager.loadNearest(PropositionView::class.java, queryEmbedding, topK = 20)

graphObjectManager.loadAll<SessionView> {
    orderBy { session.lastActivityAt.desc(); session.sessionId.desc() }
    seek { session.lastActivityAt after cursor.lastActivityAt
           session.sessionId  after cursor.sessionId }
    limit(pageSize)
}
```

Five things that cost people hours:
- **`topK` is the index's `k`, not a result count** — required relationships and `threshold`
  apply after the kNN, so you can get fewer; widen the beam with **`searchK`** (`searchK <
  topK` throws), or name a per-partition index with **`partitionLabel`**. `Scored.score`
  normalizes to `[0, 1]`, higher = more similar.
- **Keyset needs a mirroring index**: `@RangeIndex` over exactly the `orderBy` properties, in
  the same order, ending on a unique key. Index-backed keyset (`NodeIndexSeek → Limit`) is
  **Neo4j 4/5 only** — other stores block-sort (`seek` still buys stability). `indexAdvice`
  (`WARN` | `FAIL` | `OFF`, `drivine.query.index-advice`) reports a missing mirror.
- **SQL stores degrade gracefully**: without pgvector (or on a size mismatch) `loadNearest`
  scans every node; SQLite records vector/full-text indexes but makes none. Full-text is
  BM25 on SQL stores.
- **Neo4j 4 has no vector or full-text search** (`Neo4j4Grammar` throws for both). Name trap:
  Memgraph's "TEXT INDEX" *is* full-text (`@FullTextIndex`); `TextIndexSpec` / `@TextIndex`
  is Neo4j-only.

See `references/schema-and-search.md` for the full engine matrix, `vecf32` save-wrapping on
FalkorDB, and async index polling.

## Schema Management

`PersistenceManager` exposes `indexes` (`IndexManager`) and `constraints` (`ConstraintManager`)
with idempotent, drift-aware `ensure` / `recreate` / `drop` / `list` / `find`, always in
auto-commit (DDL cannot run inside a data transaction):

```kotlin
manager.indexes.ensure(RangeIndexSpec("Message", listOf("sessionId", "createdAt")))
manager.constraints.ensure(UniquenessConstraintSpec("ChatSession", "sessionId"))
// VectorIndexSpec and FullTextIndexSpec too — all specs in references/schema-and-search.md
```

`ensure` returns `EnsureResult` with **six** variants: `Created`, `AlreadyMatching`, `Drift`
(follow up with `recreate`), `Violation`, **`BlockedByIndex`** (a plain range index is in the
way of a constraint on Neo4j — drop it or pass `replaceBlockingIndex = true`), `Recreated`.

**Declarative startup route:** `SchemaCatalog` beans (or `fromFragments(...)`) applied by a
`SchemaManager`; fragment annotations are scanned in unless `drivine.schema.scan-fragments:
false`. Knobs: `drivine.schema.*` (`enabled`, `mode`, `recreate-on-drift`,
`index-build-timeout`).

**Ask capability, not identity.** Gate on `supportsSchemaManagement` — Neptune and generic
openCypher resolve to `UnsupportedSchemaGrammar`, which throws by design. Do not match
`type` against an engine allowlist.

**Async engines wait for you.** Neo4j and FalkorDB build indexes in the background: Neo4j is
awaited with `db.awaitIndex`, FalkorDB polled (`indexOperationsAreAsync`) — bounded by
`drivine.schema.index-build-timeout` (default 60s), so drop-then-`ensure` cannot resurrect
a phantom.

## Pitfalls

| Pitfall | Fix |
|---------|-----|
| `ConnectionProperties(type = ...)` omitted | `type` is required; fields are `userName` / `databaseName` |
| Using the deprecated `factory.get()` object manager | `factory.stateless()`; migrate saves per the reference table |
| Expecting `save` to remove dropped relationships | Stateless save adds/removes none — name fields in `Replace` or use `update` |
| Reusing the object you passed to `save` | `save` returns the object carrying new stamps; the input may be stale |
| `CascadeType.DELETE_ALL` on a save | Cascade is a delete/deleteAll argument only; `DELETE_ALL` has no stateless-save equivalent |
| `QuerySpecification.withDialect(...)` | Does not exist — dialect is `ConnectionProperties.cypherDialect` |
| Treating `execute(spec)` as returning rows | It returns `Unit`; read rows via `query`/`getOne`/`queryResult` |
| Assuming `queryBatch` is atomic | Default loops `query`, **not** atomic — `saveAll` calls `queryBatch`; overriding only `executeBatch` is a trap |
| Hand-written SQL on a SQL store as a plain string | Plain strings are Cypher since 0.9.0 — wrap SQL in `sqlStatement(...)` |
| SQLite over your own `DataSource` | Use `JdbcConnectionProvider.sqlite(...)` — it opens WAL and registers functions; in-memory paths refused |
| Oracle `databaseName` = container name | It is the *service* (e.g. `FREEPDB1`); index the id of every node type you save |
| Writing your own Cypher around `@NodeStamp` nodes | Mark writes with `Stamps.setClause`/`linksClause` or the write is invisible to stamp checks |

## Testing

`@EnableDrivine` + `@EnableDrivineTestConfig` over `database.datasources` in
`application-test.yml`. **Default (CI mode)** starts the engine's Testcontainer and overrides
host/port/password; a `USE_LOCAL_<ENGINE>` toggle (or `-Dtest.<engine>.use-local=true`)
runs against your instance instead.
Containers: `DrivineTestContainer` (Neo4j — there is no `Neo4jTestContainer`),
`FalkorDbTestContainer`, `MemgraphTestContainer`, `OracleTestContainer`, `PostgresTestContainer`;
SQLite needs none. Details and image warnings: `references/testing-and-tools.md`.

## When NOT to Use

- **Not a relational ORM.** Even with the SQL stores, Drivine models *graph* data (nodes,
  relationships, traversals); plain relational data belongs in Spring Data JPA/JDBC.
- **Not an Embabel agent framework.** Agent/`@Action` code goes in `embabel-agent`; DICE
  propositions, their extraction pipeline, and the Drivine internals of `dice-starter-sqlite`
  / its Neo4j stores go in `embabel-dice`. This skill is the graph client layer beneath them.
- **Not for Gremlin/TinkerPop or RDF/SPARQL stores** — Drivine4j speaks Cypher dialects only.
- **Not for embedded JVM graph engines used as caches** (TinkerGraph, Neo4j Embedded) —
  `EMBABEL` covers the in-process Cypher case.
- **Not for embedding generation.** Drivine never computes vectors — supply your own
  embeddings and a dimension source.

## Reference Files

- `references/persistence-manager.md` — `QuerySpecification`, statement languages,
  transactions (incl. coroutines), batches, capability flags, `NativeDriverSource`, RETURN rules
- `references/object-manager.md` — `StatelessGraphObjectManager`: stateless contract,
  `Replace`/`NullPolicy` saves, `update`/`create`/`patch`, cascade delete, type-safe DSL,
  grouped reads, `edges`, annotations table, `@NodeStamp`, legacy migration
- `references/schema-and-search.md` — specs, `SchemaCatalog`/`SchemaManager`, `EnsureResult`,
  capability flags, vector/full-text search, keyset pagination, 8-engine matrix, pitfalls
- `references/multi-db.md` — engines, `DatabaseType`, per-engine `ConnectionProperties`,
  dialects, Cypher on relational stores, store-layout migration, multi-datasource setup
- `references/java-and-codegen.md` — requirements, install matrix, Spring/non-Spring setup,
  KSP + APT codegen, model file, Java query DSL, Java interop rules
- `references/testing-and-tools.md` — `@EnableDrivineTestConfig`, local toggles, container
  inventory and image warnings, `BulkImport` (Postgres), spec harness, `drivine4j-cli`

## Sources

- Upstream: `https://github.com/liberation-data/drivine4j` (tag `v11.0.0`, commit `02d495a`);
  local corpus `raw/drivine4j-docs-v11.0.0/` at that tag; Maven Central publication
  confirmed 2026-12-13.