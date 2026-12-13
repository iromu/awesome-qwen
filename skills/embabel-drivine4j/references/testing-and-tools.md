Grounded at drivine4j v11.0.0 (tag v11.0.0, commit 02d495a; verified against src at the same tree).

# Testing and Tools

## Automated test configuration

`@EnableDrivineTestConfig` (`org.drivine.autoconfigure`, starter) wires datasources for tests from
`application-test.yml` `database.datasources` entries, choosing per datasource `type` between a Testcontainer and a local
instance. Put it beside `@EnableDrivine` on a test configuration (`docs/12-testing.md`):

```kotlin
@Configuration
@EnableDrivine
@EnableDrivineTestConfig
class TestConfig
```

- **Default (CI mode):** starts the engine's container and overrides host/port/password from your properties.
- **Local mode:** uses `application-test.yml` as-is. Toggle with an env var or system property, verified in
  `src/main/kotlin/org/drivine/test/DrivineTestContainer.kt`:

| Engine | Env var | System property |
|---|---|---|
| Neo4j | `USE_LOCAL_NEO4J=true` | `-Dtest.neo4j.use-local=true` |
| FalkorDB | `USE_LOCAL_FALKORDB=true` | `-Dtest.falkordb.use-local=true` |
| Memgraph | `USE_LOCAL_MEMGRAPH=true` | `-Dtest.memgraph.use-local=true` |
| Oracle | `USE_LOCAL_ORACLE=true` | `-Dtest.oracle.use-local=true` |
| Postgres | `USE_LOCAL_POSTGRES=true` | `-Dtest.postgres.use-local=true` |

Local-instance connection settings (`TEST_CONTAINERS.md`): Neo4j reads `NEO4J_LOCAL_URL`, `NEO4J_LOCAL_USERNAME`,
`NEO4J_LOCAL_PASSWORD`; FalkorDB/Memgraph/Oracle/Postgres read their `*_LOCAL_HOST` / `*_LOCAL_PORT` vars. A Spring Boot
test through `@EnableDrivineTestConfig` takes a local instance's settings from its own datasource properties instead.

## Testcontainer inventory

All live in `org.drivine.test` in the core `src/main` (verified):

| Class | Engine | Default image | Image override |
|---|---|---|---|
| `DrivineTestContainer` | Neo4j (with APOC Core in any image) | `neo4j:latest` (`DEFAULT_IMAGE`) | `NEO4J_TEST_IMAGE` / `-Dtest.neo4j.image` |
| `FalkorDbTestContainer` | FalkorDB | `falkordb/falkordb:latest` | — |
| `MemgraphTestContainer` | Memgraph | `memgraph/memgraph:latest` | — |
| `OracleTestContainer` | Oracle Database Free | `gvenzl/oracle-free:23-faststart` | `ORACLE_TEST_IMAGE` / `-Dtest.oracle.image` |
| `PostgresTestContainer` | Postgres + pgvector | `pgvector/pgvector:pg17` | `POSTGRES_TEST_IMAGE` / `-Dtest.postgres.image` |

There is no class named `Neo4jTestContainer` — the Neo4j container is `DrivineTestContainer` itself; a plain Testcontainers
`Neo4jContainer` of your own also works (set `test.neo4j.use-local=true` and supply host/port/password yourself).
SQLite needs no container (file in a temp dir).

URL helpers (verified on `DrivineTestContainer`; Oracle/Postgres expose `getConnectionUsername()` / `getConnectionPassword()`):
`getConnectionUrl()` (bolt URL), `getConnectionUsername()`, `getConnectionPassword()`. Manual wiring (`docs/12-testing.md`):

```kotlin
val props = ConnectionProperties(
    host = extractHost(DrivineTestContainer.getConnectionUrl()),
    port = extractPort(DrivineTestContainer.getConnectionUrl()),
    userName = DrivineTestContainer.getConnectionUsername(),
    password = DrivineTestContainer.getConnectionPassword(),
    type = DatabaseType.NEO4J,
    databaseName = "neo4j"
)
return DataSourceMap(mapOf("neo" to props))
```

Oracle notes: container user/password `drivine`/`drivine`, service `FREEPDB1`; a local instance must match.
Postgres notes: user/password `drivine`/`drivine`, database `drivine`.

Image warnings (`TEST_CONTAINERS.md`, `docs/12-testing.md`):
- Avoid Neo4j 5.26.0–5.26.3, 2025.01, 2025.02: they write the wrong relationship type for Cypher's dynamic
  relationship type (neo4j/neo4j#13597); fixed in 5.26.4 and 2025.03.
- Oracle: use a regular image, not a slim one — a slim image has no Oracle Text, so full-text tests search without an index.

## Bulk import

`org.drivine.bulk.BulkImport` (verified in `src/main/kotlin/org/drivine/bulk/BulkImport.kt`) writes many nodes and
relationships at once on **Postgres**; it writes the same rows a `save` writes, far faster. Use it for loading a large
graph from an export, a generated dataset or another store; use `saveAll` for application writes. On Oracle and SQLite it
refuses the provider with a `DrivineException`.

```kotlin
val provider = registry.connectionProvider("default") as JdbcConnectionProvider
val report = BulkImport(provider).run {
    nodes("Person", key = "id", rows = people, lowercased = listOf("email"))
    relationships("OWNS", BulkImport.End("Person", "id"), BulkImport.End("Repo", "slug"),
        owners.map { BulkImport.Pair(it.person, it.repo, mapOf("since" to it.since)) })
}
```

- Kotlin: `run(maintenanceMegabytes: Int = 1024, writes: …)` with a receiver lambda; `nodes`/`relationships` take a
  `Sequence` (and `Iterable` overloads). From Java, `run` takes a `Consumer<BulkImport.Writer>` and the row methods take
  `Iterable` (`docs/20-bulk-import.md`).
- `BulkImport.End(label, key)`; `BulkImport.Pair(from, to, properties = emptyMap())`.
- Nodes first (each call: one label's nodes as property maps; `key` names the property relationships find them by;
  nulls left out; each node gets its own stamp — a row holding `__drivine.stamp` is refused). `lowercased` names
  properties a fragment marks `@CaseInsensitive` (`org.drivine.annotation.CaseInsensitive`, verified). `otherLabels`
  adds labels. Duplicate keys refuse the import; duplicates among relationships are created as `CREATE` makes them.
- One transaction on its own connection; the import drops the edge table's foreign keys and indexes while it runs and
  rebuilds them at the end (`maintenanceMegabytes` is the `maintenance_work_mem` it uses). Run it outside any
  application transaction — a Spring/JTA transaction connection is refused.

## Cypher spec harness (conformance)

drivine4j publishes its spec runner beside the library as a test-jar, classifier `tests`
(`org.drivine:drivine4j:<version>:tests`), holding `org.drivine.cypher.spec.CypherSpec` and
`CypherSpecHarness` (verified in `src/specRunner/kotlin`). `CypherSpecHarness.FILES`: `queries.yaml`, `writes.yaml`,
`temporal.yaml`, `results.yaml`. Run it from a JUnit 5 `@TestFactory`; holds name stores/cases a store cannot pass yet,
a held step is still run and must still fail (`docs/12-testing.md`). The jar declares no dependencies — add JUnit
Jupiter, kotlin-test, Jackson YAML and Jackson's Kotlin module beside it.

## drivine4j-cli

`org.drivine:drivine4j-cli:11.0.0` — **published on Maven Central** (version dirs 0.10.0, 9.0.0, 10.0.0,
10.1.0, 11.0.0; metadata lastUpdated 2026-12-12T22:49Z, probed 2026-12-13). The `settings.gradle`
comment "not published yet" is stale — Central's metadata is the publication oracle, not repo
comments. The numbered docs suite carries no CLI usage documentation, though, so this skill gives
the coordinate only; do not teach installation or usage from it.