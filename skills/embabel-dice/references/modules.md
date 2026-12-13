# Modules and coordinates - the real list at 0.5.0

The root `pom.xml` declares **ten published modules**. The six `embabel-dice-*` artifactIds
(`-core`, `-neo4j`, `-prolog`, `-vector`, `-agent`, `-rest`) that older guidance listed are
**fabricated** and occur zero times upstream - that fact is unchanged at 0.5.0.

| artifactId (`com.embabel.dice`) | What it is | Pull it in when |
|------|------|------|
| `dice-dependencies` | BOM: lines up every published DICE module and the Drivine version DICE is built against. Does **not** manage Spring Boot. | **Always** - import in `dependencyManagement`, leave versions off DICE deps |
| `dice-starter` | `dice` + `dice-storage-autoconfigure`, wired for the in-memory stores. Base of the other starters. | Spring Boot without a database |
| `dice-starter-neo4j` | `dice-starter` + `dice-storage` + Drivine's Spring Boot starter (Neo4j driver). One entry under `database.datasources` and DICE uses its Drivine stores. | propositions in Neo4j |
| `dice-starter-sqlite` | `dice-starter` + `dice-storage` + Drivine's starter + `sqlite-jdbc`. A `SQLITE` entry under `database.datasources` and DICE uses its Drivine stores. | durable local-file storage, no server |
| `dice-starter-mcp` | `dice-starter` + `dice-mcp-autoconfigure` + the agent framework's MCP-server module (`embabel-agent-starter-mcpserver`). | DICE tools exported over MCP |
| `dice` | Core: `Proposition` model, `PropositionStore`/`PropositionRepository` SPIs, extraction pipeline, revision, conflict detection, entity resolution, graph/Prolog/memory projectors, queries, incremental analysis, in-memory + JSON-file stores, tuProlog, optional REST, evidence, audit APIs, quarantine SPI | Always - everything depends on it |
| `dice-storage` | Drivine implementation of `PropositionRepository`, `ChunkHistoryStore`, `DecayManager` - **Neo4j or SQLite** (Drivine 0.10.0, `StatelessGraphObjectManager`), plus `DrivineMetamodelVersionStore`, `DrivineDriftReportStore`, `DrivineAuditLogStore`, `SqliteWorldProgression` | persistent propositions |
| `dice-storage-autoconfigure` | Spring Boot autoconfig: Drivine stores when Drivine is configured and in-memory otherwise, `PersistenceManager` + `StatelessGraphObjectManager` from the data source, scheduled decay, multi-signal collector, `MetamodelAutoConfiguration` | assembling modules yourself; the starters bring it in |
| `dice-report` | `ReportProjector`, `StructuredReportProjector`, `RationaleProjector`, `SemanticLinkDiscoverer` | human-readable output |
| `dice-ingestion` | ingestion SPI turning artifacts into chunks, with a content-hash ledger | feeding files/documents in |
| `dice-metamodel` | Schema governance: content-hash stamping, declared-schema contract, diffing, drift checking, non-destructive quarantine | governing a graph's schema; `dice-storage-autoconfigure` brings it in |
| `dice-mcp-autoconfigure` | Exports the DICE MCP tools | assembling yourself; `dice-starter-mcp` brings it in |
| `dice-store-conformance` | Abstract JUnit suites, one per store interface (`com.embabel.dice.conformance`) | writing a storage backend - **test scope** |

**Unpublished** (reactor profile `unpublished-modules`, active by default, switched off by
`-Psonatype` for Central releases): `dice-integration-tests` (test-only cross-feature harness),
`dice-user-guide` (the AsciiDoc guide), `build-support`. They exist upstream but are **not on
Maven Central** - never put them in a dependency snippet.

There is still **no per-backend projection module**: vector, graph, Prolog and memory are
*features*, not artifacts. Graph storage is one `dice-storage` module over Drivine, and the
backend is chosen by starter classpath (see `pipeline.md` / `projections.md`), not by an
artifactId.

## Install pattern at 0.5.0

BOM first, then one starter - no bean definitions, no versions on the DICE deps:

```xml
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>com.embabel.dice</groupId>
            <artifactId>dice-dependencies</artifactId>
            <version>${dice.version}</version>   <!-- 0.5.0 on Central -->
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <!-- In-memory stores. Swap for dice-starter-neo4j or dice-starter-sqlite
         for persistent storage. -->
    <dependency>
        <groupId>com.embabel.dice</groupId>
        <artifactId>dice-starter</artifactId>
    </dependency>
</dependencies>
```

Backend selection needs no DICE property: with `dice-starter-neo4j` or `dice-starter-sqlite` on
the classpath, DICE uses its Drivine stores when the application has a Drivine
`PersistenceManager` bean (the starter builds it from your `database.datasources` entry) and its
in-memory stores otherwise. The old `embabel.dice.store.type` switch is **deprecated since
0.5.0** - see `projections.md`.

`embabel-agent-api` and `embabel-agent-rag-core` are `provided` in `dice`: your application
brings the actual embabel-agent version at runtime.