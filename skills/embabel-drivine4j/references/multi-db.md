# Multi-Database Configuration Reference

Grounded at drivine4j v11.0.0 (tag v11.0.0, commit 02d495a; verified against src at the same tree).
Corpus paths below are relative to `raw/drivine4j-docs-v11.0.0/`; src paths under `src/main/kotlin/org/drivine/`.

## Table of Contents

1. [Engines](#engines)
2. [DatabaseType — Current Enum](#dbtype--current-enum)
3. [ConnectionProperties](#connectionproperties)
4. [Building Providers](#building-providers)
5. [Multiple Datasources](#multiple-datasources)
6. [Engine Notes](#engine-notes)
7. [Cypher Dialects](#cypher-dialects)
8. [Cypher on Relational Stores](#cypher-on-relational-stores)
9. [Store Layout Migration](#store-layout-migration)
10. [Testing](#testing)
11. [Pitfalls](#pitfalls)

## Engines

Seven engine families plus one in-process engine, from one codebase — models, queries and DSL code
stay the same when you switch (docs/09-supported-engines.md):

| Engine | `DatabaseType` | Min version | Transport | Transactions | Auth |
|--------|----------------|-------------|-----------|--------------|------|
| Neo4j 5.x | `NEO4J` | 5.x | Bolt (7687) | Full ACID | Basic (user/pass) |
| Neo4j 4.x | `NEO4J` | 4.x | Bolt (7687) | Full ACID | Basic (user/pass) |
| FalkorDB | `FALKORDB` | — | Redis protocol (6379) | Passthrough, no multi-statement | None |
| Amazon Neptune | `NEPTUNE` | — | Bolt (8182) | Full ACID | IAM SigV4 or None (tunnel) |
| Memgraph | `MEMGRAPH` | — | Bolt (7687) | Full ACID | Basic or None |
| Oracle | `ORACLE` | 23.9 | JDBC | Full ACID | User and password |
| Postgres | `POSTGRES` | 14 (tested on 17) | JDBC | Full ACID | User and password |
| SQLite | `SQLITE` | 3.53.2 | JDBC (xerial), a file | Full ACID, one writer at a time | None (a file) |
| Embabel in-process Cypher | `EMBABEL` | — | none — no wire | per the provider you register | n/a |

The corpus README states it directly: "A graph database client library for Java and Kotlin
supporting **Neo4j**, **FalkorDB**, **Amazon Neptune**, **Memgraph**, **Oracle** (SQL/PGQ),
**Postgres** (plain SQL, with pgvector for vector search) and **SQLite** (a file, no server)".

## DatabaseType — Current Enum

From `src/main/kotlin/org/drivine/connection/DatabaseType.kt`, verified at v11:

```kotlin
enum class DatabaseType(
    val value: String,
    val buildableFromProperties: Boolean = true,   // false for engines with no wire to describe
    val speaksCypher: Boolean = true,              // false for a store that speaks SQL
) {
    NEO4J("NEO4J"),
    POSTGRES("POSTGRES", speaksCypher = false),
    NEPTUNE("NEPTUNE"),
    FALKORDB("FALKORDB"),
    MEMGRAPH("MEMGRAPH"),
    ORACLE("ORACLE", speaksCypher = false),
    SQLITE("SQLITE", speaksCypher = false),
    EMBABEL("EMBABEL", buildableFromProperties = false),
}
```

Key facts that supersede older claims:

- **`POSTGRES` is fully buildable now** — the old "forward-declared only, fails at registry
  construction" is stale. `ConnectionProviderBuilder.register` builds it (`buildPostgresProvider`).
- **`EMBABEL` is still real**: an in-process Cypher engine (compiler, evaluator and store inside the
  application process). `buildableFromProperties = false` — connection properties cannot build one,
  so the application supplies its own `ConnectionProvider` (a Spring bean with the starter, or via
  `DatabaseRegistry.register`). The starter's `databaseRegistry` bean collects `ConnectionProvider`
  beans and registers them alongside the property-built ones
  (`drivine4j-spring-boot-starter/.../DrivineConfiguration.kt`).
- `DatabaseType.fromValue(value)` parses the YAML/properties value.

## ConnectionProperties

From `src/main/kotlin/org/drivine/connection/ConnectionProperties.kt` (16 fields):

```kotlin
data class ConnectionProperties(
    val type: DatabaseType,                  // REQUIRED
    val host: String = "",                   // not read on SQLite, a file; empty for engines with no wire
    val port: Int? = null,                   // the engine's own when null: 1521 Oracle, 5432 Postgres, 7687 Bolt, 6379 FalkorDB, 8182 Neptune
    val userName: String? = null,            // capital N
    val password: String? = null,            // printed as *** by toString
    val idleTimeout: Int? = null,
    val connectionTimeout: Int? = null,      // 5,000 ms default in the builder
    val poolMax: Int? = null,                // 40 default in the builder
    val databaseName: String? = null,        // Oracle: the service; Postgres: the database; SQLite: the file's path; FalkorDB: the graph
    val defaultGraphPath: String? = null,    // Oracle/Postgres/SQLite: the name of the graph and its tables (default "drivine")
    val protocol: String? = null,            // Bolt engines default to "bolt"; meaningless (warned) on JDBC stores
    val cypherDialect: CypherDialect? = null,
    val falkorDbTransactionMode: FalkorDbTransactionMode? = null,   // WARN default
    val region: String? = null,              // Neptune; falls back to $AWS_REGION then "us-east-1"
    val neptuneAuth: NeptuneAuthMode? = null,  // IAM or NONE; builder default IAM
    val defaultLanguage: QueryLanguage? = null,  // null = Cypher; SQL makes plain strings SQL on a SQL store
)
```

`toString` prints the password as `***`, so logging properties doesn't show it. What each engine
reads (verified in `ConnectionProviderBuilder`'s build methods):

- **Neo4j**: `userName` required; port 7687 (non-standard warns); `idleTimeout` warns (unsupported).
- **Neptune**: no username/password for Bolt auth — `region` + `neptuneAuth`; database not used.
- **Memgraph**: empty credentials accepted by default.
- **FalkorDB**: `databaseName` defaults to `"graph"`; `falkorDbTransactionMode` defaults `WARN`;
  dialect `NEO4J_4`/`NEO4J_5` refused with "Use FALKORDB instead".
- **Oracle**: `userName` and `databaseName` (the service) required; port 1521; `cypherDialect` and
  `protocol` ignored with a warning.
- **Postgres**: `userName` and `databaseName` required; port 5432; dialect/protocol warned as on
  Oracle; the pool sends strings untyped (`stringtype=unspecified`).
- **SQLite**: `databaseName` is the file path, required; host/protocol/cypherDialect ignored with a
  warning; port, user, password and timeouts not read; an in-memory path is refused.
- **EMBABEL**: nothing buildable — `register` rejects with "supply their own ConnectionProvider".

## Building Providers

`DatabaseRegistry` (`connection/DatabaseRegistry.kt`) keys providers by name and preserves
registration order. Constructing it from a `DataSourceMap` builds every entry whose type has
`buildableFromProperties = true`; an `EMBABEL` entry's language is still checked (SQL default
refused) but its provider is code, registered afterwards.

- `connectionProvider(name = "default")` and `resolveDatabaseName("default")` resolve to the
  **first-registered** datasource. `databaseNames` gives all names in registration order.
- `register(provider)` adds or replaces by provider name.

`ConnectionProviderBuilder` (`connection/ConnectionProviderBuilder.kt`) — fluent, per-field:

```kotlin
val registry = DatabaseRegistry(dataSourceMap)
val provider = registry.builder()
    .withType(DatabaseType.FALKORDB)
    .host("localhost").port(6379).databaseName("mygraph")
    .cypherDialect(CypherDialect.FALKORDB)
    .register("graph")            // name defaults to "default"; returns an existing provider if one is registered
```

- `register` requires a host — **except SQLite**, built from its file path alone — and rejects a
  `buildableFromProperties = false` type up front with a message telling you to supply your own
  `ConnectionProvider`.
- `withProperties(properties)` takes everything a `ConnectionProperties` sets; what it leaves null
  keeps the builder's own defaults (pool of 40, 5,000 ms connection timeout).
- `defaultLanguage(QueryLanguage.SQL)` is refused as SQL-default on a Cypher-only engine
  (`languageRefusal`), before anything else.

For a JDBC store without YAML, go straight to `JdbcConnectionProvider`
(`connection/JdbcConnectionProvider.kt`):

```kotlin
// A HikariCP pool Drivine owns, closed by end():
val provider = JdbcConnectionProvider.pooled(
    "graph", DatabaseType.ORACLE, JdbcConnectionProvider.oracleUrl("localhost", 1521, "FREEPDB1"), "app", "secret",
    graphName = "drivine",
)
// SQLite: use this factory, NOT a DataSource of your own — it opens WAL, the write lock and
// registers the functions Drivine's statements call on each connection:
val sqlite = JdbcConnectionProvider.sqlite("graph", "/var/data/app.db", graphName = "drivine")
```

URL helpers: `JdbcConnectionProvider.oracleUrl(host, port, service)` →
`jdbc:oracle:thin:@//host:port/service`; `JdbcConnectionProvider.postgresUrl(host, port, database)`
→ `jdbc:postgresql://host:port/database`. The primary constructor
`(name, type, dataSource, subtypeRegistry, ownsDataSource, graphName, setsNoAdaptivePlans,
defaultLanguage)` takes a `DataSource` the application already has — Drivine neither closes nor
configures it (on Postgres set `stringtype=unspecified` yourself; on Oracle, pass
`setsNoAdaptivePlans = false` to leave your sessions alone, or give HikariCP's `connectionInitSql`
the `JdbcConnectionProvider.ORACLE_SESSION_INIT` block).

## Multiple Datasources

`DataSourceMap` is `data class DataSourceMap(val dataSources: Map<String, ConnectionProperties>)`.
With the starter, bind YAML at prefix `database` (docs/11-multi-database-support.md, corpus README):

```yaml
database:
  datasources:
    analytics:
      type: NEO4J
      host: analytics.neo4j.com
      database-name: analytics
    users:
      type: NEO4J
      host: users.neo4j.com
      database-name: users
```

Name the datasource at the factory call — that is the verified path
(`PersistenceManagerFactory.get(database, type)`, `GraphObjectManagerFactory.stateless(database)`):

```kotlin
@Component
class AnalyticsRepository(private val factory: PersistenceManagerFactory) {
    val manager: PersistenceManager = factory.get("analytics")
}

@Bean
fun analyticsObjects(factory: GraphObjectManagerFactory): StatelessGraphObjectManager =
    factory.stateless("analytics")
```

docs/11 also shows `@Qualifier("analytics") val manager: PersistenceManager` injection; the
starter's `DrivineConfiguration` registers no per-datasource manager beans, so treat the qualifier
form as unverified in src — `factory.get("analytics")` is what the starter publishes.

Without Spring, the `Drivine` facade (docs/07 Ktor example):

```kotlin
val drivine = Drivine(DataSourceMap(mapOf("neo" to ConnectionProperties(/* … */))))
val gom = drivine.graphObjectManager("neo")
// … drivine.close()
```

## Engine Notes

### Neo4j

The default engine. Bolt on 7687. Neo4j 5.x supports `EXISTS { pattern }`, APOC Extended,
`CALL { }` subqueries and `COLLECT { }`; collection sorting defaults to APOC (`ApocSortMapsEmitter`)
and can be overridden to a `CALL` subquery emitter. Neo4j 4.x uses the deprecated `exists(pattern)`
function, requires APOC Extended for collection sorting, and has no `CALL { }` subquery support —
`CypherDialect.NEO4J_4` vs `NEO4J_5` differ only in DML and share one schema grammar.

### FalkorDB

In-memory graph database built on Redis; extremely fast, no multi-statement transactions. Port
6379.

- **Jedis 8 required**: Spring Boot's dependency management sets an older one (6.0.0 on Boot 3.5,
  7.4.1 on Boot 4.1) and a managed version wins over Drivine's, so a FalkorDB datasource fails at
  start-up with `NoSuchMethodError` on `DefaultJedisClientConfig.Builder.autoNegotiateProtocol`.
  Set `<jedis.version>8.0.1</jedis.version>` (Maven property or a `dependencyManagement` entry
  declared BEFORE the BOM import) or `ext['jedis.version'] = '8.0.1'` (Gradle with the Boot plugin).
- `FalkorDbTransactionMode.WARN` (default): `startTransaction`/`commitTransaction` no-ops,
  `rollbackTransaction` warns, a batch of more than one statement runs statement by statement with a
  warning. `STRICT`: `startTransaction` throws `UnsupportedOperationException`, and a multi-statement
  batch (`executeBatch`, `queryBatch`, `saveAll`, `patchAll`) is refused with
  `NonAtomicBatchException` before any of it runs.
- An object-manager `save` is one statement and so still atomic; an `update` is two.
- Upstream gaps Drivine works around (docs/09, all re-verified at v11): nested pattern
  comprehensions returned NULL before FalkorDB#1888 (Drivine projects a nested view with a `CALL`
  subquery prolog); FalkorDB 6 empties a pattern comprehension that follows one nesting another in
  the same projection (#3004); `collect()` on null includes null maps (#1889, Drivine filters with
  `CASE WHEN IS NOT NULL`); FalkorDB 6 plans an `OPTIONAL MATCH` of several hops wrongly (#3332, a
  `@GraphPath` field works around it) and scans a label for a parenthesized `WHERE` (#3331, Drivine
  writes no parentheses around indexed conditions).
- `CASCADE DELETE_ORPHAN` is supported on current FalkorDB (#1890 fixed); older builds are not
  supported for orphan delete.
- FalkorDB makes no uniqueness constraint over a `@CaseInsensitive` copy (a dotted property is
  refused by `GRAPH.CONSTRAINT`); a range index over the copy is made and serves the lookup.

### Amazon Neptune

AWS's managed graph database over Bolt, two auth modes (`NeptuneAuthMode.IAM` / `NONE`), port 8182.

- **IAM SigV4** (production): `neptune-auth: IAM` + `region`, AWS credentials from the standard
  chain, and the AWS SDK on the classpath (`software.amazon.awssdk:auth`, `:regions`,
  `:http-client-spi`, docs use 2.31.3). Tokens refresh before expiry. Builder default when
  `neptuneAuth` is unset is `IAM`.
- **No auth** (development): `neptune-auth: NONE` with an SSH tunnel:
  `ssh -N -o ServerAliveInterval=60 -L 8182:your-cluster.neptune.amazonaws.com:8182 ec2-user@bastion-ip`.
- Known limitations: no `date()` function (use string dates or `datetime()`); no list/array property
  values (annotate collection fields with `@JsonPacked`); `collSortMaps` uses
  `{key: 'prop', order: 'asc'}` syntax (differs from APOC).
- **No schema management**: `CypherDialect.NEPTUNE.schemaGrammar()` is
  `UnsupportedSchemaGrammar`, so `supportsSchemaManagement` is false and DDL ops throw.
- Per docs/09, the stateless object manager, `@NodeStamp` and grouped reads have not been run
  against Neptune (stated as of 0.1.0 and not retracted at v11) — loading and querying are.

### Memgraph

In-memory, Bolt-compatible, Neo4j-flavoured Cypher. Drivine reuses the Neo4j driver stack — only
the dialect differs. Port 7687; empty credentials work by default.

Full ACID transactions; `EXISTS { pattern }` and nested pattern comprehensions supported, so
`@GraphView` queries use the same inline projector as Neo4j. No APOC — use MAGE for procedures;
collection sorting uses `CALL` subqueries by default. **No `CascadeType.DELETE_ORPHAN`**: Memgraph
cannot use `EXISTS` inside `WITH`, so a save or delete that asks for it throws
`UnsupportedOperationException`; on `StatelessGraphObjectManager`,
`Replace(field, removedTargets = DELETE_UNREFERENCED)` works. Switch the image to
`memgraph/memgraph-platform` for MAGE algorithms or Memgraph Lab.

### Oracle

Oracle Database 23.9 or later over JDBC (driver `com.oracle.database.jdbc:ojdbc11`, added by you).
Oracle does not speak Cypher: Drivine reads a graph with SQL/PGQ (`GRAPH_TABLE`) and writes it as
rows. Drivine needs 23.9 because Cypher's `randomUUID()` compiles to Oracle's `UUID()`; a provider
reads the version from its first connection's metadata, and on an older Oracle plain SQL runs while
a Cypher statement is refused with the version found (`JdbcConnectionProvider.oracleRefusal`).

- Storage: `<graph>_node (nid, labels, props, stamp)`, `<graph>_edge (eid, src, dst, type, props)`
  with `labels`/`props` as JSON, `<graph>_schema` for what Drivine made; plus seven helper
  functions (`<graph>_nulls_equal`, `<graph>_era`, `<graph>_era_date`, `<graph>_temporal_key`,
  `<graph>_temporal_arith`, `<graph>_list_text`, `<graph>_text_float`) made with `CREATE PROCEDURE`
  (`RESOURCE` role); a graph made by an earlier version gains the ones it lacks.
- Graph name rules: letters, digits and underscores, begins with a letter, at most 114 characters.
- Pool: HikariCP (`pool-max` 40 default, `connection-timeout` 5,000 ms, `idle-timeout`); the pool
  asks the database as it is made, so an unreachable service fails registration. 64 statements kept
  prepared per connection (`oracle.jdbc.implicitStatementCacheSize`); a **compiled** Cypher
  statement is prepared again each run (kept ones can ORM — ORA-04036), so the object manager is
  the faster way to Oracle.
- Sessions: each Oracle session is set to `OPTIMIZER_ADAPTIVE_PLANS = FALSE` and
  `NLS_COMP = BINARY NLS_SORT = BINARY` on first connect unless you pass
  `setsNoAdaptivePlans = false`; `JdbcConnectionProvider.ORACLE_SESSION_INIT` is the block that
  runs both, for your own HikariCP pool.
- Index the id of each node type you save (`UniquenessConstraintSpec("Person", "id")`); without one
  a save reads the table. Hand-written id lookups in layout-1 style read every node — the
  indexed form holds the value's class and key; write the lookup in Cypher or the query DSL.
- The deprecated `GraphObjectManager.save`/`saveAll` throw `UnsupportedOperationException` on
  Oracle (loads, queries and deletes work); the Cypher migration tools don't run there.

### Postgres

Postgres 14 or later (tested on 17) over JDBC (driver `org.postgresql:postgresql`, added by you).
Plain SQL — no extension beyond pgvector, which vector search uses where the server has it. The
graph is kept in the same tables as Oracle (`labels` and `props` as `jsonb`, GIN index over
`labels`); beside them three functions `<graph>_write`, `<graph>_find`, `<graph>_owns` carry out
saves and compiled statements, plus `<graph>_list_text` and `<graph>_to_float`.

- Graph name: letters, digits, underscores, begins with a letter, at most **49** characters, folded
  to lower case (`Contracts` and `contracts` are one graph).
- The pool sends a string without a type (`stringtype=unspecified`) — set it on a `DataSource` you
  supply yourself.
- Compiled Cypher works float arithmetic, `sum()` and `avg()` in exact `numeric`: `0.1 + 0.2` is
  `0.3`. `jsonb` holds no NaN or infinity — a statement or save given one is refused.
- After emptying a graph and reloading, `ANALYZE <graph>_node, <graph>_edge;` — stale empty-table
  statistics planned 470 s reads that then take 18 ms.
- Parallel hash joins over big walks can exceed Docker's default 64 MB `/dev/shm`
  (`could not resize shared memory segment`): give the container `--shm-size=1g` or lower
  `max_parallel_workers_per_gather`/`max_parallel_maintenance_workers`.
- Vector index: partial HNSW index of pgvector; without pgvector everything else works and
  `loadNearest` measures every node (exact). Full-text: BM25 scoring with a `pg_trgm` GIN index;
  a search sees its own transaction's writes.
- The deprecated `GraphObjectManager.save`/`saveAll` and the Cypher migration tools do not run on
  Postgres, as on Oracle.
- Bulk import exists on Postgres only: `org.drivine.bulk.BulkImport` (docs/20, one transaction via
  `COPY`).

### SQLite

SQLite 3.53.2 or later over JDBC with xerial's driver (`org.xerial:sqlite-jdbc` 3.53.2.0 or later,
added by you). A graph in a file, no server. Same two tables as Oracle and Postgres, `labels` and
`props` as JSON **text** (not binary `jsonb`, so Drivine for TypeScript/Python read the same file).
Saves run through the function `drivine_write` Drivine registers on each connection; compiled
Cypher through `drivine_cypher` under a savepoint.

- `database-name` is required and names a **file** — an in-memory database is refused (each pooled
  connection would open one of its own); `JdbcConnectionProvider.sqlite(…)` refuses it in code too.
- Make the provider with `JdbcConnectionProvider.sqlite`, **not** over a `DataSource` of your own:
  only that factory opens WAL, foreign keys, a 30-second lock wait (`busyTimeoutMillis`) and
  registers the functions.
- One writer at a time; transactions are serializable and take the write lock as they begin
  (`BEGIN IMMEDIATE`); a read outside a transaction doesn't wait. Keep transactions short — over 5
  seconds logs a warning.
- Compiled Cypher needs 3.53.2: before it, a compiled statement writes a float to 15 digits
  (`0.1 + 0.2` as `0.3`), 3.49 refuses a grouped `CALL`, before 3.47 `last()` and a negative list
  index are refused (#565). On an older `sqlite-jdbc` a Cypher statement is refused saying which
  SQLite it found; plain SQL and the schema manager still run.
- `nid`/`eid` are `INTEGER PRIMARY KEY AUTOINCREMENT` (ids of deleted rows never reused); a file
  whose tables an earlier Drivine made with `INTEGER PRIMARY KEY` alone is refused with
  `ReusedIdsException` — no migration exists for it, make a new file.
- Vector and full-text indexes are recorded and nothing is made: `loadNearest`/`loadMatching`
  measure every node of the label, exact; `loadMatching` scores BM25.
- SQL of your own returning JSON: SQLite has no JSON type, so JSON is text; a statement opening
  with `/* drivine:json */` has each text value read as the JSON it is.

### EMBABEL (in-process)

`DatabaseType.EMBABEL` — compiler, evaluator and store living inside the application process, with
no wire and no container. `buildableFromProperties = false`: the application supplies its own
`ConnectionProvider`, as a Spring bean with the starter (the starter's `databaseRegistry` bean
collects `ConnectionProvider` beans; a bean whose name collides with a datasource entry wins) or
via `DatabaseRegistry.register`. `defaultLanguage = SQL` on an EMBABEL datasource is refused as its
provider is built. The corpus does not document a concrete EMBABEL provider implementation — how
one is written is out of scope of what is verified here.

## Cypher Dialects

`CypherDialect` (`query/grammar/CypherDialect.kt`) selects the `CypherGrammar` (DML divergence:
existence checks, collection sort emission, nested view projection) and the `SchemaGrammar` (DDL).
Members: `NEO4J_5`, `NEO4J_4`, `OPEN_CYPHER`, `FALKORDB`, `NEPTUNE`, `MEMGRAPH`.

- `grammar(sortEmitterOverride)` builds the DML grammar — Neo4j variants default to
  `ApocSortMapsEmitter`, the rest to `CallSubqueryEmitter`. Neo4j 4 and 5 differ only in DML.
- `schemaGrammar()` returns `Neo4jSchemaGrammar` / `MemgraphSchemaGrammar` / `FalkorDbSchemaGrammar`,
  and `UnsupportedSchemaGrammar(name)` for `NEPTUNE` and `OPEN_CYPHER`.
- The dialect is auto-detected from the database type (the builder defaults: `NEO4J_5` on Neo4j,
  `NEPTUNE`, `MEMGRAPH`, `FALKORDB` respectively; `ConnectionProvider.cypherDialect` defaults
  `OPEN_CYPHER`) and can be overridden per datasource with `cypher-dialect: NEO4J_5` in YAML
  (`NEO4J_5, NEO4J_4, FALKORDB, NEPTUNE, MEMGRAPH` per docs/09) or
  `ConnectionProviderBuilder.cypherDialect(...)`. On Oracle, Postgres and SQLite a `cypher-dialect`
  means nothing and is ignored with a warning.
- There is **no** `QuerySpecification.withDialect(...)` — dialect is a property of the datasource,
  not of a query.
- `OPEN_CYPHER` is the starting point for a new openCypher-compatible engine (inline pattern
  predicates, `CALL` subquery for filtered existence, no `EXISTS { }`, no schema DDL).

## Cypher on Relational Stores

Since 0.9.0 a statement of no language is Cypher on **every** store (docs/0.9.0-cypher-by-default.md):

| Statement | Graph engines | SQL stores before 0.9.0 | SQL stores from 0.9.0 |
|---|---|---|---|
| `withStatement("…")` | Cypher | SQL | Cypher, unless the datasource defaults to SQL |
| `withStatement(cypherStatement("…"))` | Cypher | Cypher | Cypher |
| `withStatement(sqlStatement("…"))` | sent as it is | SQL | SQL |

A SQL-default datasource: `defaultLanguage = QueryLanguage.SQL` in `ConnectionProperties`,
`defaultLanguage(QueryLanguage.SQL)` on a builder, or `default-language: SQL` in YAML. `SQL` on a
Cypher-only engine is refused at provider construction. A `CypherStatement` is compiled wherever it
appears.

What compiling gives (docs/05-cypher-on-a-relational-database.md):

- A read is a query; a write (`CREATE`, `MERGE`, `SET`, `REMOVE`, `DELETE`) is applied whole or not
  at all — a PL/SQL block on Oracle, a `pg_temp` function on Postgres, `drivine_cypher` under a
  savepoint on SQLite. A `RETURN` of several items gives a list of them for each row.
- The compiler's coverage is measured against the openCypher TCK (3,896 scenarios; scores of
  31 October 2026: Postgres 74.6% of all / 87.7% leaving out 583 refused on purpose, Oracle
  74.1%/87.1%, SQLite 73.6%/86.6%, Neo4j 98.1%). Cypher the compiler doesn't take is refused by
  name before anything is sent; text that isn't Cypher is refused with its place in the statement.
- Neo4j schema DDL (`CREATE INDEX`, `CREATE CONSTRAINT`, `DROP INDEX`, `DROP CONSTRAINT`,
  `CALL db.awaitIndexes`) given to a `PersistenceManager` on a SQL store is applied through the
  schema manager, not run as a query.
- Where stores differ: temporal values come back as ISO 8601 text (`queryResult` gives `java.time`
  on every store); Postgres computes float arithmetic in exact decimal; SQLite corrects for
  rounding in sums; Oracle reads an empty text as the other stores do though its own is null;
  NaN/infinity handling differs (Oracle stores them, Postgres refuses a write given one, SQLite
  stores an infinity and refuses a write given NaN); negative zero is lost on Oracle and Postgres;
  `CALL { … } IN TRANSACTIONS` is one statement on SQL stores.
- `manager.explain(spec)` prints the SQL a Cypher statement compiles to; `manager.plan(spec)` the
  store's plan — both nothing run, SQL stores only (graph engines refuse).

## Store Layout Migration

docs/19-migrating-a-store-layout.md. Drivine 0.8.0+ holds a graph on Postgres, Oracle and SQLite
in **store layout 2** (a temporal value as a tagged map of its ISO 8601 text and sort key; a float
stays a float; a property whose name begins with `$` is held under one more `$`). Every drivine4j
before 0.8.0 wrote **layout 1** (each value as the store's JSON alone). Neo4j, Memgraph and
FalkorDB hold values natively and have no store layout.

A graph still holding your nodes in layout 1 is refused on its first connection with a
`StoreLayoutException` that names the graph. Two ways forward: export with the Drivine version that
wrote it and import with this one, or migrate in place with
`org.drivine.migration.StoreLayoutMigration`:

```kotlin
val declarations = StoreLayoutMigration.declarationsOf(Person::class.java) +
    StoreLayoutMigration.declarationsOf("KNOWS", Knows::class.java) +
    listOf(Declaration("Event", "at", Kind.DATE_TIME))

val migration = StoreLayoutMigration(provider)
val report = migration.migrate(declarations, dryRun = true)   // writes nothing
val final  = migration.migrate(declarations)                  // 1000 rows at a time (batchSize), resumable
```

- Layout 1 can't tell which texts are dates/moments, which whole numbers are floats, which byte
  lists are bytes — `declarationsOf` derives them from a fragment's fields; an undeclared property
  is kept as layout 1 held it. `java.time.Duration` (saved as seconds), `@JsonPacked` fields and
  `@JsonSerialize`/`@JsonFormat` fields get no declaration.
- Before: stop all writers, take a backup (no down-migration), run outside any application
  transaction (Postgres/Oracle take two connections at once — the pool needs room for two).
- `MigrationReport.Status`: `MIGRATED`, `CURRENT`, `EMPTY`, `DRY_RUN`, `INVALID` (declare
  otherwise, correct, or `keepInvalid = true`), `COLLISIONS` (fix the rows with the store's tools,
  run again), `IN_PROGRESS` (a dry run of a part-way graph — run again to resume), `REFUSED`,
  `FAILED`. A migration stopped at any moment resumes with the same declarations and `keepInvalid`.
- After: the migration makes no indexes or constraints (it drops layout 1's) — your schema plan
  makes them at the app's next start; the count store (`<graph>_count2`) is left empty; node ids
  and the graph's stamp are kept.

## Testing

`@EnableDrivine` + `@EnableDrivineTestConfig` over datasources in `application-test.yml`:

```kotlin
@Configuration
@EnableDrivine
@EnableDrivineTestConfig
class TestConfig
```

- `USE_LOCAL_NEO4J=true` / `USE_LOCAL_ORACLE=true` / `USE_LOCAL_POSTGRES=true` run against your
  local instance; unset, a Testcontainer starts. `OracleTestContainer` uses
  `gvenzl/oracle-free:23-faststart` (override `ORACLE_TEST_IMAGE` / `-Dtest.oracle.image`);
  `PostgresTestContainer` uses `pgvector/pgvector:pg17` (`POSTGRES_TEST_IMAGE` /
  `-Dtest.postgres.image`). SQLite needs no container.
- Oracle tests are left out of a plain `./gradlew test` (image large, wants 2 GB): run with
  `ORACLE_TESTS=true ./gradlew :test --tests '*Oracle*'`. Postgres tests run by default
  (`POSTGRES_TESTS=false` skips).
- Fixtures that work on every store: `SqlCypherFixtures.over(persistenceManager)` /
  `.run(...)` / `.clear(...)` (Cypher on the SQL stores via the compiler; a fixture in SQL is
  marked `sqlStatement(...)`), and `SqlCypherFixtures.forStore(persistenceManager)` which is the
  manager itself on a graph engine and the fixtures on a SQL store — one test serves every store.
  `TestCleanup.beforeEach(persistenceManager, "my-test")` deletes the nodes whose `createdBy` is
  the tag, in SQL on Oracle as in Cypher elsewhere.
- Without Spring, build the provider over the container directly:
  `JdbcConnectionProvider.pooled("graph", DatabaseType.POSTGRES, PostgresTestContainer.getJdbcUrl(), PostgresTestContainer.getConnectionUsername(), PostgresTestContainer.getConnectionPassword())`.

## Pitfalls

- Don't carry the old claims: `POSTGRES` is buildable at v11 (it was forward-declared at 0.0.81),
  and git tags do exist (v0.5.0 … v11.0.0).
- `defaultLanguage = SQL` on Neo4j/FalkorDB/Memgraph/Neptune/EMBABEL throws as the provider is
  built — SQL defaults exist only for the SQL stores.
- On SQL stores a plain string is Cypher since 0.9.0; hand-written SQL must be marked
  `sqlStatement(...)`, or the datasource must default to SQL.
- The starter artifact coordinate is `org.drivine:drivine4j-spring-boot-starter` (attested in the
  corpus README at 11.0.0) — no longer build-derived.
- FalkorDB under Spring Boot: the managed Jedis version wins and breaks start-up — pin Jedis 8.
- SQLite: never wrap your own `DataSource`; `JdbcConnectionProvider.sqlite` is the only factory
  that configures the connections Drivine's statements need. In-memory paths are refused.
- SQLite: an old-layout file is refused with `ReusedIdsException` and there is no migration —
  start a new file.
- Oracle: `databaseName` is the *service* (e.g. `FREEPDB1`), not the container; at most 114 chars
  for the graph name; index the id of every node type you save.
- Postgres: graph names fold to lower case and cap at 49 chars; `ANALYZE` after bulk reloads;
  watch `/dev/shm` in containers.
- `register` requires a host for every engine except SQLite; `EMBABEL` never builds from
  properties — register a `ConnectionProvider`.
- Dialect is per-datasource (`cypher-dialect` / `ConnectionProperties.cypherDialect`), never
  per-query; on SQL stores it is ignored with a warning.

## See Also

- [SKILL.md](../SKILL.md) — version pinning, requirements, API choice
- [persistence-manager.md](persistence-manager.md) — `PersistenceManager`, `QuerySpecification`, transactions
- [object-manager.md](object-manager.md) — annotations and DSL operators
- [schema-and-search.md](schema-and-search.md) — indexes, vector/full-text, keyset