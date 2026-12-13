# PersistenceManager — Low-Level Query API

Grounded at drivine4j v11.0.0 (tag v11.0.0, commit 02d495a; verified against src at the same tree).
Corpus paths below are relative to `raw/drivine4j-docs-v11.0.0/`.

## Table of Contents

1. [Overview](#overview)
2. [Interface Surface](#interface-surface)
3. [Obtaining Managers](#obtaining-managers)
4. [QuerySpecification](#queryspecification)
5. [Statement Languages](#statement-languages)
6. [RETURN Rules and Result Shapes](#return-rules-and-result-shapes)
7. [Transactions](#transactions)
8. [Batches](#batches)
9. [Capability Flags](#capability-flags)
10. [Subtypes](#subtypes)
11. [Native Driver Access](#native-driver-access)
12. [Pitfalls](#pitfalls)

## Overview

`PersistenceManager` executes hand-written statements: you own the statement, the parameter
bindings and the mapping. Reach for it over the object manager for graph algorithms, migrations,
bulk one-off operations, or an existing Cypher codebase. Cypher runs on every engine; on
Postgres, Oracle and SQLite it is compiled to SQL first (see [multi-db.md](multi-db.md)).

## Interface Surface

Current surface, from `src/main/kotlin/org/drivine/manager/PersistenceManager.kt`:

```kotlin
interface PersistenceManager {
    val database: String
    val type: DatabaseType
    val grammar: CypherGrammar                        // dialect grammar; a SQL store still gives one, nothing reads it
    val indexes: IndexManager
    val constraints: ConstraintManager
    val supportsSchemaManagement: Boolean             // default true
    val storeIdentity: StoreIdentity                  // default resolves via StoreIdentityResolver
    val atomicBatches: Boolean                        // default true
    val graphName: String?                            // default null; set where the store names a graph
    val schemaGrammar: SchemaGrammar?                 // default null

    fun <T: Any> query(spec: QuerySpecification<T>): List<T>
    fun <T: Any> getOne(spec: QuerySpecification<T>): T               // exactly one or throws
    fun <T: Any> maybeGetOne(spec: QuerySpecification<T>): T?         // zero or one
    fun <T: Any> optionalGetOne(spec: QuerySpecification<T>): Optional<T>
    fun execute(spec: QuerySpecification<*>)                          // returns Unit
    fun executeBatch(specs: List<QuerySpecification<*>>)              // default: loops execute
    fun queryBatch(specs: List<QuerySpecification<*>>): List<List<Any?>>  // default: loops query, NOT atomic
    fun queryResult(spec: QuerySpecification<*>): QueryResult         // default throws UnsupportedOperationException
    fun explain(spec: QuerySpecification<*>): String                  // default throws
    fun plan(spec: QuerySpecification<*>): QueryPlan                  // default throws
    fun registerSubtype(baseClass: Class<*>, labels: List<String>, subClass: Class<*>)
}
```

Notes on each, all verified in src:

- `execute` returns **`Unit`** — no `ExecutionResult`, no records to walk. To read rows use
  `query`/`getOne`/`maybeGetOne`/`optionalGetOne` with `.transform(...)`, or `.map { }` /
  `.mapWith(RowMapper)` on the spec.
- `executeBatch` joins the ambient transaction or runs one transaction on one connection. Its
  interface default just loops `execute` (no extra atomicity); the managers Drivine provides
  override it.
- `queryBatch` is `executeBatch` that also returns each statement's rows. **Its default is not
  atomic** — it loops `query`, each statement on its own. A custom implementation that overrides
  only `executeBatch` must override `queryBatch` too, because
  `StatelessGraphObjectManager.saveAll` calls `queryBatch`
  (`PersistenceManager.kt`, "The default is not atomic" doc comment).
- `queryResult` gives a statement's result as it is — columns named as the store names them, rows
  of `GraphNode` / `GraphRelationship` / `GraphPath` with labels and types — for callers that show
  results (console, CLI) rather than map them. A spec that maps its results (`transform`, `filter`,
  `map`) is refused; use `query`. On Neo4j and Memgraph it also gives `counts` of what a write
  wrote (`QueryResult.COUNTS`); FalkorDB and the SQL stores give none (empty).
- `explain` gives the SQL a Cypher statement compiles to on Postgres, Oracle or SQLite, nothing
  run. Graph engines refuse it (they run Cypher as written). The CLI's `--explain` prints it.
- `plan` gives the store's plan of the statement (`QueryPlan.lines`): the database's plan of the
  compiled SQL on Postgres/Oracle/SQLite, the store's plan of the Cypher on Neo4j/Memgraph/FalkorDB.
  CLI's `--explain=plan` prints it.
- All three of `queryResult`, `explain` and `plan` default to `UnsupportedOperationException` on a
  manager that does not override them.

## Obtaining Managers

The factory idiom is attested at v11 — `PersistenceManagerFactory` (`src/main/kotlin/org/drivine/manager/PersistenceManagerFactory.kt`):

```kotlin
@JvmOverloads
fun get(database: String = "default", type: PersistenceManagerType = PersistenceManagerType.DELEGATING): PersistenceManager
```

`PersistenceManagerType` has `TRANSACTIONAL`, `NON_TRANSACTIONAL`, `DELEGATING` (default). The
factory caches one `PersistenceManagerEntry` per name — all three managers built together:

- `NonTransactionalPersistenceManager` owns the schema managers (DDL must run in auto-commit) and
  reports `supportsSchemaManagement` from its `ConnectionProvider`.
- `TransactionalPersistenceManager` runs statements on the ambient transaction and **borrows**
  `indexes`/`constraints`/`graphName`/`schemaGrammar` from the non-transactional manager the
  factory supplies. With no schema source it reports `supportsSchemaManagement = false` and its
  `indexes`/`constraints` accessors throw a `DrivineException` telling you to obtain managers
  through `PersistenceManagerFactory` or use a non-transactional manager.
- `DelegatingPersistenceManager` routes at runtime by whether a transaction is in flight.

Outside Spring, the `Drivine` facade builds the same graph from a `DataSourceMap`
(`src/main/kotlin/org/drivine/Drivine.kt`):

```kotlin
val drivine = Drivine(DataSourceMap(mapOf("neo" to ConnectionProperties(type = DatabaseType.NEO4J, /* … */))))
val manager = drivine.persistenceManager("neo")   // default argument: "default" = first registered
val transactions = drivine.transactions           // Transactions(transactionContextHolder)
// … drivine.close() shuts everything down
```

The Spring Boot starter (`org.drivine:drivine4j-spring-boot-starter:11.0.0`, coordinate attested in
the corpus README) registers, via `DrivineConfiguration`
(`drivine4j-spring-boot-starter/src/main/kotlin/org/drivine/autoconfigure/DrivineConfiguration.kt`),
the beans `SubtypeRegistry`, `DatabaseRegistry`, `TransactionContextHolder`,
`DrivineTransactionManager` (as `PlatformTransactionManager`), `Transactions`,
`PersistenceManagerFactory` and `GraphObjectManagerFactory`; `@EnableDrivine` imports the same
configuration. A `ConnectionProvider` bean you declare registers alongside the property-built ones —
that is the seam for engines properties cannot describe (`DatabaseType.EMBABEL`).

`drivine4j-spring` (without Boot) holds `DrivineTransactionManager` and the test utilities; the
starter is auto-configuration over it. `drivine4j` (core) runs with any framework or none.

## QuerySpecification

Full builder surface, all verified in `src/main/kotlin/org/drivine/query/QuerySpecification.kt`:

```kotlin
QuerySpecification
    .withStatement("MATCH (p:Person {city: $city}) RETURN properties(p)")  // String or Statement
    .bind(mapOf("city" to city))
    .transform(Person::class.java)
```

| Method | Purpose |
|--------|---------|
| `withStatement(String \| Statement)` | start the builder (companion; returns `QuerySpecification<Any>`) |
| `bind(Map<String, Any?>)` | named parameter bindings |
| `bindObject(key, value)` | serialize one object to a Neo4j-compatible map via Jackson |
| `render(params)` / `renderParam(key, value)` | inline a value into the statement text (not a binding) |
| `transform(Class<U>)` | map result rows to a target type; reified extension `.transform<U>()` exists |
| `map((T) -> U)` | post-process each mapped result |
| `mapWith(RowMapper<U>)` | map raw rows yourself (transforms to `Map` first, then applies the mapper) |
| `filter((T) -> Boolean)` | client-side predicate |
| `filterIsInstance(Class<U>)` / reified `filterIsInstance<U>()` | client-side type narrowing |
| `limit(n)` / `skip(n)` | row bounds |
| `addPostProcessors(vararg ResultPostProcessor)` / `addParameterCoercers(vararg ParameterCoercer)` | extension hooks |

There is **no** `withDialect(...)` — dialect selection is a property of the datasource
(`ConnectionProperties.cypherDialect` or `ConnectionProviderBuilder.cypherDialect(...)`; see
[multi-db.md](multi-db.md)).

`bindObject` goes through the Neo4j `ObjectMapper`, which converts `Enum` to `String`, `UUID` to
`String`, and `Instant`/`Date` to an **`OffsetDateTime` at offset zero** (`…Z`, no zone — the
corpus's docs/08-api-reference.md wording; the old skill's `ZonedDateTime` claim is superseded),
includes nulls by default (a bound map can carry explicit nulls), and ignores unknown properties
when deserializing. Exclude nulls per property with `@JsonInclude(JsonInclude.Include.NON_NULL)`.
This governs low-level binding only — whether a null field clears a property on an object-manager
save is `NullPolicy`'s decision. A `@NodeStamp`-field object binds with its stamp under the field's
own name, not `__drivine.stamp`.

## Statement Languages

`QueryLanguage` (`src/main/kotlin/org/drivine/query/QueryLanguage.kt`): `PLATFORM_DEFAULT`,
`CYPHER`, `SQL`. Statement wrappers (`src/main/kotlin/org/drivine/query/Statement.kt`):
`Statement(text, language)`, `CypherStatement(text)`, `SqlStatement(text)`, and the helpers
`cypherStatement(text)` / `sqlStatement(text)`.

Since 0.9.0 a statement of no language (`withStatement("…")`) is **Cypher on every store** —
compiled to SQL on Postgres, Oracle and SQLite (docs/0.9.0-cypher-by-default.md). A datasource can
make SQL its default instead with `defaultLanguage` on `ConnectionProperties`
(`defaultLanguage: QueryLanguage? = null`, unset = Cypher), `defaultLanguage(QueryLanguage.SQL)` on
a `ConnectionProviderBuilder`, or `default-language: SQL` in YAML. `SQL` as the default of a store
that runs only Cypher (Neo4j, FalkorDB, Memgraph, Neptune, EMBABEL) is refused as its provider is
built. Details and the migration steps: [multi-db.md](multi-db.md#cypher-on-relational-stores).

## RETURN Rules and Result Shapes

Return exactly one map or one scalar per row; a `RETURN` of several items gives **a list of them
for each row** (docs/05-cypher-on-a-relational-database.md), which does not map cleanly with
`transform`. NULLs among loose columns break the mapping.

```cypher
-- WRONG
RETURN a.name, a.age, b.title

-- RIGHT
RETURN { name: a.name, age: a.age, title: b.title } AS result
RETURN properties(p)
RETURN count(p) AS total
```

How row values come back (docs/07-core-features.md):

- A node or relationship in a row — whole column, inside a list, or inside a map — comes back as a
  map of its properties (`collect(n)`, `nodes(p)`, `relationships(p)`, `[n, m]`, `{actor: n}` all
  give maps). On FalkorDB a node's map also holds its `labels`, a relationship's its `_type`,
  `_source`, `_destination`.
- A path inside a list or map comes back as `{nodes, edges}`. A path that is a whole column comes
  back as the driver's `org.neo4j.driver.types.Path` on Neo4j and Memgraph, and `{nodes, edges}` on
  FalkorDB.
- On Postgres, Oracle and SQLite a temporal value comes back as its ISO 8601 text where a graph
  engine's driver gives a `java.time` value; `queryResult` gives the `java.time` value on every
  store (temporal as text on the SQL stores for `query`).
- `queryResult` refuses a spec that maps its results, and has no columns for a statement that
  returns nothing (a schema command among them).

## Transactions

### Spring (`drivine4j-spring`, registered by the starter)

`DrivineTransactionManager`
(`drivine4j-spring/src/main/kotlin/org/drivine/transaction/DrivineTransactionManager.kt`) is a
Spring `AbstractPlatformTransactionManager`. Everything Spring does with transactions works with
Drivine: `@Transactional` with any propagation but `NESTED`, `TransactionTemplate`, `@Rollback` in
tests, and other transaction managers in the same application (name Drivine's with
`@Transactional("drivineTransactionManager")` where there are several — the starter's bean is
`drivineTransactionManager`). The starter registers it, and so does `@EnableDrivine`.

### Blocks (`Transactions`)

Inject `Transactions` (the starter makes the bean; outside Spring, `drivine.transactions` —
`src/main/kotlin/org/drivine/transaction/Transactions.kt`, constructed over a
`TransactionContextHolder`):

```kotlin
fun onboard(person: Person, hire: Hire) = transactions.transaction {
    gom.save(person)
    gom.save(hire)
} // both commit here; a throw out of the block rolls both back

fun audit(hire: Hire) = transactions.transaction(Propagation.REQUIRES_NEW) { gom.save(hire) }
```

`transaction(propagation = REQUIRED, rollback = false, block)` returns what the block returns.
From Java the block is a `Callable`; `transactionWithoutResult` takes a `Runnable`.

| `propagation` | With a transaction in progress | Without one |
|---|---|---|
| `REQUIRED` (default) | joins it | begins one |
| `REQUIRES_NEW` | sets it aside, begins one | begins one |
| `SUPPORTS` | joins it | runs without one |
| `MANDATORY` | joins it | refuses: `IllegalTransactionStateException` |
| `NEVER` | refuses: `IllegalTransactionStateException` | runs without one |
| `NOT_SUPPORTED` | sets it aside, runs without one | runs without one |
| `NESTED` | refused (with or without one) | refused (`DrivineTransactionManager` has `isNestedTransactionAllowed = false`; Spring runs NESTED as REQUIRED without one) |

- The block that began the transaction commits when it returns, rolls back when anything is thrown
  out of it, a checked exception too. A block that joined leaves its end to the code that began it;
  a joining block that throws and is caught still commits, as for `@Transactional`.
- `transaction(rollback = true) { }` rolls back though nothing failed — for a test.
- `@Transactional` methods and blocks share one transaction either way round.
- The transaction is the thread's, as Spring's is. A block can't suspend.
- On FalkorDB, `falkorDbTransactionMode` says what a block does: in `WARN` it runs and a rollback
  undoes nothing; in `STRICT` its first statement is refused.

`@DrivineTransactional` (annotation in `src/main/kotlin/org/drivine/transaction/DrivineTransactional.kt`)
is a bare marker annotation in src — no Spring meta-annotations, no semantics of its own to verify;
docs/07 shows it as an alternative to `@Transactional` but do not rely on Spring intercepting it.

### Coroutines (`drivine4j-coroutines`)

A coroutine can resume on another thread after a suspension point, so add
`org.drivine:drivine4j-coroutines:11.0.0` (brings `kotlinx-coroutines-core`). It adds suspend
extensions in `org.drivine.transaction` (`drivine4j-coroutines/src/main/kotlin/org/drivine/transaction/SuspendingTransactions.kt`):

```kotlin
suspend fun <T> Transactions.transactionSuspending(
    propagation: Propagation = Propagation.REQUIRED,
    rollback: Boolean = false,
    block: suspend CoroutineScope.() -> T,
): T

suspend fun <T> Drivine.transactionSuspending(/* same parameters */): T   // delegates to transactions.transactionSuspending
```

- The transaction is kept in the coroutine's context and put on whichever thread the coroutine
  resumes on, so the block can suspend or switch dispatcher and stay in it; the blocking code
  underneath (managers, `@Transactional` methods, `transaction { }` blocks) finds it as always.
- Propagations and `rollback` behave as for `transaction { }`. Drivine's calls are blocking calls,
  and so are the commit and rollback, which run where `transactionSuspending` was called: call it on
  a dispatcher for blocking work such as `Dispatchers.IO`.
- Nesting works either way round, but a block finds a Spring/`runBlocking` transaction only on that
  thread: after `withContext(Dispatchers.IO)` it begins one of its own.
- **Coroutines launched in the block (`launch`, `async`, `flowOn`) don't share its transaction**: a
  statement they run, or a joining block they run, is refused with `IllegalTransactionStateException`.
  Run the work in the block itself, or give each coroutine `transactionSuspending(Propagation.REQUIRES_NEW) { }`.
  `launch(coroutineContext) { }` would share it (kotlinx treats it like `withContext`) — don't.
- Two coroutines that both find the thread's transaction can't run blocks in it at once; the second
  is refused.
- Spring's `@Transactional` on a `suspend fun` is not Drivine's to run: Spring hands those to a
  reactive transaction manager, and `DrivineTransactionManager` is the imperative one.

## Batches

`executeBatch` / `queryBatch` run their statements in one transaction on the managers Drivine
provides, or in the transaction they are called in. Whether a batch of several statements is applied
whole is `atomicBatches`: true on every provider except FalkorDB
(`ConnectionProvider.atomicBatches` defaults true; only `FalkorDbConnectionProvider` overrides it
false — Oracle, Postgres and SQLite are full ACID per the docs/09 engine table). A batch of one
statement runs with no transaction and is applied whole on every engine.

FalkorDB, `atomicBatches == false`: a batch of more than one runs statement by statement and logs a
warning (`FalkorDbTransactionMode.WARN`, the default), or is refused with `NonAtomicBatchException`
before any of it runs (`STRICT`).

```kotlin
manager.executeBatch(listOf(createPersonSpec, linkToOrgSpec))
```

## Capability Flags

Ask the manager, not `type`:

- `supportsSchemaManagement` — whether `indexes` and `constraints` can do anything on this
  database. It is the **grammar** that can or cannot, not the engine name: Neptune and generic
  openCypher resolve to `UnsupportedSchemaGrammar`, which throws on every operation by design,
  while an engine you have never heard of may be perfectly capable. Do not match `type` against a
  list of known-good engines. `TransactionalPersistenceManager` reports `false` when the factory
  gave it no schema source.
- `atomicBatches` — see [Batches](#batches).
- Schema DDL always executes in auto-commit; it cannot run inside an open data transaction
  (`PersistenceManager.kt` property docs; Neo4j schema DDL given as Cypher to a SQL store is
  applied through the schema machinery outside any transaction).
- `storeIdentity` — stable identity of the store; ask this, not the connection string, when
  deciding whether a manager is pointed at the store its data came from.
- `graphName` — the graph a SQL store's tables are named after, where the store names one
  (default `"drivine"`, `JdbcConnectionProvider.DEFAULT_GRAPH`); null on engines that have none.

## Subtypes

`registerSubtype` is still on the interface — explicit label-to-subtype registration for
polymorphic `transform` reads outside the graph API:

```kotlin
manager.registerSubtype(SessionUser::class.java, listOf("SessionUser", "GuideUser"), GuideUser::class.java)
// now .transform(SessionUser::class.java) yields GuideUser instances
```

Under the hood this feeds the `SubtypeRegistry` (`src/main/kotlin/org/drivine/mapper/SubtypeRegistry.kt`,
also offering `registerWithLabels` and `register(baseClass, vararg Pair<String, Class<*>>)`) that
the object manager uses for sealed hierarchies.

## Native Driver Access

`NativeDriverSource<T : Any>` is still the driver escape hatch
(`src/main/kotlin/org/drivine/connection/NativeDriverSource.kt`):

```kotlin
interface NativeDriverSource<T : Any> { val nativeDriver: T }
```

Verified implementers: `Neo4jConnectionProvider : ConnectionProvider, NativeDriverSource<Driver>`
(the bolt driver) and `JdbcConnectionProvider : ConnectionProvider, NativeDriverSource<DataSource>`
(the JDBC pool). Providers with no client to give do not implement the interface, so `as?` yields
null — a typed answer, not a failure. The documented downcast idiom:

```kotlin
val driver = (provider as? NativeDriverSource<*>)?.nativeDriver as? Driver
    ?: error("$forWhom speaks the bolt driver directly; ${provider.type} has none")
```

The returned object stays owned by the provider — it is closed by `ConnectionProvider.end()`, so
never close it yourself. Prefer this over rebuilding a client from connection properties: that
opens a second pool and drifts from the provider's configuration.

## Pitfalls

- `execute` returns `Unit`. There is no result object to walk; use the `query` family or
  `queryResult`.
- A custom `PersistenceManager` that overrides only `executeBatch` is a trap: `saveAll` calls
  `queryBatch`, whose default is **not** atomic.
- `queryResult`, `explain`, `plan` throw on managers that don't override them — check or catch.
- Loose multi-column `RETURN` does not map. One map or one value per row, always.
- `@Transactional` on a `suspend fun` will not run on `DrivineTransactionManager`; use
  `transactionSuspending`.
- `launch`/`async` inside a transaction block are refused with `IllegalTransactionStateException`
  unless given `REQUIRES_NEW` — and `launch(coroutineContext)` silently shares the transaction,
  which is unsafe on every driver.
- `Propagation.NESTED` is refused everywhere with Drivine (no savepoints).
- On FalkorDB, `rollbackTransaction` warns instead of undoing (`WARN`): what ran before a failure
  stays applied.
- `bindObject` binds nulls by default — a bound map can carry explicit nulls; use
  `@JsonInclude(NON_NULL)` per property if that is not what you want.
- Don't match `type` against a list of schema-capable engines; ask `supportsSchemaManagement`.

## See Also

- [SKILL.md](../SKILL.md) — version pinning, requirements, API choice
- [multi-db.md](multi-db.md) — engines, `DatabaseType`, connection properties, dialects
- [object-manager.md](object-manager.md) — annotated models and the DSL
- [schema-and-search.md](schema-and-search.md) — `indexes` / `constraints`, vector and full-text