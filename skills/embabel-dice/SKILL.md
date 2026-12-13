---
name: embabel-dice
description: Build proposition-based knowledge graphs and agent memory with Embabel DICE (Domain-Integrated Context Engineering), the Kotlin/Apache-2.0 library on the embabel-agent framework. Use when the user mentions Embabel DICE, the dice, dice-starter, dice-dependencies or dice-metamodel Maven modules, proposition extraction or revision, PropositionPipeline, processOnce or processText, PropositionQuery, the Memory facade, MemoryProjector or ScopedMemory, agentic recall, confidence-weighted facts, entity resolution with EscalatingEntityResolver or NameNormalizer, scoped reads, evidence assembly, graph/Prolog/memory projection, Drivine or Neo4j/SQLite proposition storage, exposing dice_recall / dice_list / dice_store / dice_get over MCP, schema drift checks with quarantine, or audit history. Covers the real module list, starters, property prefixes and configuration defaults.
metadata:
  author: "Iván Rodríguez Murillo <wantez@gmail.com>"
  version: 0.5.0
  category: ai-agents
  tags: [embabel, dice, knowledge-graph, agent-memory, propositions, mcp, kotlin, java]
---

# Embabel DICE - Domain-Integrated Context Engineering

DICE extracts confidence-weighted propositions from text, stores them as the system of record, and
projects them to typed backends (graph, Prolog, agent memory, reports). Kotlin, Apache-2.0, built on
the Embabel agent framework. Current release: **0.5.0** on Maven Central.

```
Source -> PropositionPipeline -> Propositions (system of record) -> Projections
```

## Instructions

1. Treat `references/upstream-state.md` as the source of truth for what exists in current DICE; where this guide and a README/blog disagree, trust the version pins and module list stated there.
2. Work through Steps 1–11 in order (Install → Schema → Pipeline → Entity resolution → Extract/persist → Query → Agent memory → Projections → Maintenance → MCP exposure → Metamodel governance); each step builds on the previous, so don't jump ahead except when fixing an existing app.
3. Use only the two annotations in "Annotation Surface - only two DICE annotations exist" and the property prefixes in "Configuration - real prefixes only" — anything else is invented.
4. Before finalizing, cross-check "Common Pitfalls" and the "Verification Checklist", and confirm scope against "When NOT to Use".

## Upstream state

The verified upstream drift notes moved to `references/upstream-state.md`. **Tags now exist**
(`v0.2.0`…`v0.5.0`, all on Central) - the 0.2.0-era "no tags, no releases" fact is retired, and the
README's install block is correct at 0.5.0. Still verify pins against `pom.xml`/Central for the
version you are on.

## Modules and configuration

The full module list moved to `references/modules.md`: ten published modules (including the
`dice-dependencies` BOM and `dice-starters`), four starters (`dice-starter`, `dice-starter-neo4j`,
`dice-starter-sqlite`, `dice-starter-mcp`), and the unpublished test/guide modules.

## Configuration - real prefixes only

The old `dice.memory.*` / `dice.resolver.*` block matches **no documented property prefix** and must
not be reproduced. Do not "unify" the prefixes - upstream really does split them
(`reference/configuration-properties.adoc` heads a section "Read by `dice`. Note the prefix: `dice.`,
not `embabel.dice.`").

| Prefix | Owner class | Read by |
|--------|-------------|---------|
| `embabel.dice.store.*` | `DiceStoreProperties` (+ `world-progression.enabled` from the environment) | `dice-storage-autoconfigure` |
| `embabel.dice.collector.*` | `CollectorProperties` | `dice-storage-autoconfigure` |
| `embabel.dice.source-analyzer` | bound by `LlmSourceAnalyzer` | `dice` |
| `embabel.dice.mcp.*` | `DiceMcpProperties` | `dice-mcp-autoconfigure` |
| `embabel.dice.metamodel.*` | `MetamodelProperties` (EXPERIMENTAL) | `dice-storage-autoconfigure` |
| `dice.security.api-key.*` | `DiceApiKeyProperties` | `dice` - **`dice.`, not `embabel.dice.`** |

```yaml
embabel:
  dice:
    store:
      # NO type key - embabel.dice.store.type is DEPRECATED since 0.5.0.
      # Backend = starter classpath + whether Drivine is configured.
      decay:
        enabled: true
        interval-ms: 3600000
        k: 2.0              # = Proposition.DEFAULT_DECAY_K
        prune-stale: false
      vector-index:
        enabled: true       # Neo4j only
    mcp:
      enabled: true          # default false
      min-confidence: 0.5    # default 0.5
      default-limit: 10      # default 10; must be 1..100 or startup fails
      writes-enabled: false  # default false; gates dice_store
    metamodel:               # EXPERIMENTAL; wired only with a DeclaredSchemaSource bean
      enabled: true          # default true; false removes every metamodel bean
      drift:
        mode: observe        # off | observe (default)
dice:
  security:
    api-key:
      enabled: true
      keys:
        - ${DICE_API_KEY}
```

The `0.5` / `10` defaults belong to `embabel.dice.mcp.*` (`DiceMcpProperties`), not to any
`dice.memory.*` key. LLM provider configuration belongs to embabel-agent and Neo4j/SQLite connection
settings to Drivine - "DICE reads neither".

## Step 1 - Install: BOM + one starter

Import the `dice-dependencies` BOM in `dependencyManagement`, then one starter - no bean
definitions, no versions on the DICE deps:

```xml
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>com.embabel.dice</groupId>
            <artifactId>dice-dependencies</artifactId>
            <version>0.5.0</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
<dependencies>
    <!-- dice-starter (in-memory) | dice-starter-neo4j | dice-starter-sqlite | dice-starter-mcp -->
    <dependency>
        <groupId>com.embabel.dice</groupId>
        <artifactId>dice-starter</artifactId>
    </dependency>
</dependencies>
```

With a Drivine starter on the classpath, DICE uses its Drivine stores when the application has a
Drivine `PersistenceManager` bean (the starter builds it from your `database.datasources` entry -
`NEO4J` or `SQLITE` type) and its in-memory stores otherwise. `embabel.dice.store.type` still works
but is **deprecated since 0.5.0** and logs a warning. JSON-file storage is a user-defined
`JsonFilePropositionRepository` bean (no infrastructure, not for concurrent writers).

## Step 2 - Schema (Embabel Agent types, not DICE types)

`DataDictionary`, `DynamicType`, `ValidatedPropertyDefinition`, `ContextId`, `Cardinality`,
`DomainType`, `PropertyDefinition` are all **`com.embabel.agent.core.*`**. They are not DICE
types and their full guidance belongs to the `embabel-agent` skill.

```kotlin
import com.embabel.agent.core.*
import com.embabel.dice.common.validation.*

val personType = DynamicType(
    name = "Person",
    description = "A person",
    ownProperties = listOf(
        ValidatedPropertyDefinition(
            name = "name",
            validationRules = listOf(
                NotBlank,                     // an object - no parentheses
                NoVagueReferences(),
                LengthConstraint(maxLength = 150)
            )
        )
    ),
    parents = emptyList(),
    creationPermitted = true
)

val schema = DataDictionary.fromDomainTypes("my-schema", listOf(personType))
```

Shipped validation rules: `NotBlank`, `NoVagueReferences()`, `LengthConstraint(maxLength)`,
`MinWordCount(n)`, `PatternConstraint()`, and the combinators `AllOf()` / `AnyOf()`.

## Step 3 - Pipeline (immutable, static factories)

`PropositionPipeline` is immutable; every `with*` returns a new instance. There is **no**
`PropositionPipeline.builder()`.

```java
var extractor = LlmPropositionExtractor
    .withLlm(llmOptions)
    .withAi(ai)
    .withPropositionRepository(repository)
    .withSchemaAdherence(SchemaAdherence.DEFAULT);

var pipeline = PropositionPipeline
    .withExtractor(extractor)
    .withRevision(reviser, repository)
    .withMentionFilter(new SchemaValidatedMentionFilter(schema));
```

0.5.0 withers: `withNameNormalizer(...)` (Step 4), `withMentionGrounding(...)`,
`withMentionFilter(filter, RejectedMentionHandling)`, `withUngroundedMentions(...)`. The pipeline
checks each mention against its own proposition's text and emits `UngroundedMentionsFound` per
chunk; ungrounded mentions are kept by default. Java can also name the extractor's builder:
`LlmPropositionExtractor.builder(llm)`. `SchemaAdherence` has exactly three values - `STRICT`,
`DEFAULT`, `RELAXED` (`LOOSE` is not one of them): `STRICT` locks entity types and predicates;
`DEFAULT` locks types, allows any predicate (the usual choice); `RELAXED` prefers the schema
without requiring it.

## Step 4 - Entity resolution

```java
var resolver = EscalatingEntityResolver.create(entityRepository, llmCandidateBakeoff);  // ambiguity -> LLM
var noMint   = EscalatingEntityResolver.create(entityRepository);                        // no bakeoff (0.5.0)
var chain    = new ChainedEntityResolver(List.of(
    new KnownEntityResolver(knownEntities),
    EscalatingEntityResolver.create(entityRepository, bakeoff)));
```

Both factory forms take `NamedEntityDataRepository` and an optional bakeoff (`@JvmOverloads`).
Searchers (cheapest first): `ByIdCandidateSearcher`, `ByExactNameCandidateSearcher`,
`NormalizedNameCandidateSearcher`, `PartialNameCandidateSearcher`, `FuzzyNameCandidateSearcher`,
`VectorCandidateSearcher`, `AgenticCandidateSearcher`. **Name comparison is a `NameNormalizer`**
(0.5.0): the standard `PersonNameNormalizer` applies person rules **only to `Person`-labelled
entities** - "Series A Round" no longer collapses onto "Series B Round". Migrate old behavior with
`PersonNameNormalizer.english().forEveryName()`; other labels with `withPersonLabels("Contact")`.
Do not add `InMemoryEntityResolver` by hand for a `process()` run; the pipeline adds it when
minting is on. `LevelResult` reports the `ResolutionLevel` per answer - that distribution is the
tuning diagnostic. Tune towards **under**-merging: a duplicate can be collected later, a bad merge
cannot be unpicked.

## Step 5 - Extract and persist

```java
var context = new SourceAnalysisContext(schema, resolver, new ContextId("user:42"))
    .withKnownEntities(KnownEntity.asCurrentUser(user))
    .withRelations(relations)
    .withMintNewEntities(true);            // off by default

var chunk = new Chunk("chunk-1", "Ada Lovelace worked with Charles Babbage.");
var results = pipeline.process(List.of(chunk), context);
results.persist(propositionRepository, namedEntityDataRepository);   // inside your own transaction
```

Java one-shot: `pipeline.processText(text, sourceId, context)` is non-null and uses the `sourceId`
**as the chunk id**, so grounding carries your stable source id. `process*` returns **unsaved**
`PersistablePropositions` on purpose; dropping it discards the work. `persist` saves only referenced
entities, then the propositions, then the structural links.

Dedup: `processOnce(text, sourceId, context, historyStore)` returns `null` on a repeat of the same
content; omit the store for no dedup. For growing sources use
`PropositionIncrementalAnalyzer(pipeline, historyStore, formatter, WindowConfig(...), contentHasher)`
and `analyzer.analyze(source, context)`; `IncrementalPropositionExtraction` stores each chunk
through a `PersistUnitWriter` (sequential unless you bind another). `InMemoryChunkHistoryStore` is
for tests - production should persist (`docs/design/durable-storage.md`).

## Step 6 - Query

Every query starts from a scope: `PropositionQuery.forContextId(ctxId)` or the Java-friendly
`PropositionQuery.againstContext("user:42")` (String overload, 0.5.0). There is deliberately **no**
`create()` factory - it would make "load everything" the shortest thing to write.

```java
var base = PropositionQuery.againstContext("user:42");
repository.query(base.withMinEffectiveConfidence(0.7)
                     .withStatus(PropositionStatus.ACTIVE)
                     .withAllEntities(adaId, babbageId)     // claims about the pair
                     .withMinReinforceCount(3)
                     .withEffectiveConfidenceAsOf(lastMonth)  // valid-time reads (0.5.0)
                     .withLimit(20));
```

Filter axes: scope (`entityId`, `anyEntityIds`, `allEntityIds`), lifecycle (`statuses`, `pinned`,
`minLevel`, `maxLevel` - and `QUARANTINED` since 0.5.0), time (`createdAfter`, `revisedAfter`,
`accessedAfter`, `effectiveConfidenceAsOf`), belief (`minConfidence`, `minEffectiveConfidence`,
`belowEffectiveConfidence`, `minImportance`, `minReinforceCount`, `minTrustScore`), shape
(`orderBy`, `limit`). Capabilities are optional per backend - check before relying on one:
`VectorSearchCapable`, `GraphTraversalCapable`, `GraphQueryCapable`, `TemporalQueryCapable`, and
the 0.5.0 store contract (`StoreCapabilities.find`, `SCOPED_READS`, `SCOPED_VECTOR_SEARCH`,
`FILTERED_VECTOR_SEARCH`). `RetrievalRouter` picks a `RetrievalMode` when you would rather not
choose. For reads held to a **set** of contexts under a budget, use scoped reads
(`references/scoped-reads.md`); a `VectorSearchRequest` must now name a context.

## Step 7 - Agent memory

```java
var memory = Memory.forContext(contextId)          // or forContext("user:42") String overload
    .withRepository(propositionRepository)
    .withProjector(DefaultMemoryProjector.DEFAULT)
    .withTopic("the user's project context")
    .withUseWhen("when the user asks about their projects")   // 0.5.0
    .withEagerSearchAbout(recentConversationText, 10)
    .withEagerTopicSearch(5)
    .withEagerQuery(q -> q.orderedByEffectiveConfidence().withLimit(3))
    .withProvenance(sourceResolver)                          // 0.5.0: cite sources
    .withContextBudget(budget)                               // 0.5.0 EXPERIMENTAL: token budget
    .narrowedBy(q -> q.withEntityId("alice-123"));

ai.withReferences(memory).respond(prompt);
```

Two tiers: eager (`contribution()` preloads into the system prompt) plus on-demand (`tools()`
exposes a search tool, auto-deduplicated against the eager set). Defaults: `withMinConfidence`
`0.5`, `withDefaultLimit` `10`. `narrowedBy` constrains **every** query and the LLM cannot escape
it. **embabel-agent 1.5.4 removed `Memory.toolObject()`** - use `promptRunner.withReference(memory)`.
For multi-context reads use `ScopedMemory.forReads(reads, spec, budget)` (EXPERIMENTAL). The bucketed
read side is `MemoryProjector.project(...)` -> `MemoryProjection` (four `KnowledgeType` buckets
`SEMANTIC`/`EPISODIC`/`PROCEDURAL`/`WORKING`); `MemoryRetriever` answers `recall` / `recallAbout` /
`recallByType` / `recallRecent`. `propositionRepository.pin(id)` exempts a claim from decay-driven
reclamation. For typed context-assembly payloads with citations and confidences, see
`references/evidence.md`.

## Step 8 - Projections (four, and they are rebuildable views)

| Projection | Types | Note |
|------------|-------|------|
| Graph | `GraphProjector`, `RelationBasedGraphProjector`, `LlmGraphProjector`, `GraphProjectionService` | edges carry lineage; `Reconciler` is idempotent; `LlmGraphProjector` gained a `withLlm(...)` builder entry |
| Prolog | `PrologProjector`, `DefaultPrologProjector`, `PrologEngine`, `PrologTypes` | experimental; tuProlog |
| Memory | `MemoryProjector`, `MemoryProjection`, `DefaultMemoryProjector` | four knowledge-type buckets |
| Report | `ReportProjector`, `StructuredReportProjector`, `RationaleProjector` | in `dice-report` |

```java
var projector = RelationBasedGraphProjector.from(relations).withLenientPolicy();
var outcome = projector.projectAll(propositions, schema);

var service = GraphProjectionService.create(graphProjector, persister, schema);
var result = service.projectAndPersist(propositions);
```

Policy withers: `withPolicy(policy)`, `withLenientPolicy([threshold])` (default 0.7),
`withDefaultPolicy([threshold])` (default 0.85). There is **no** `StrictProjectionPolicy`,
`VectorProjector` or `OracleProjector`. Vector is a store capability plus a fixed `@VectorIndex` on
`PropositionNode.embedding`; NL question answering is `Oracle` / `LlmOracle` / `ToolOracle` under
`com.embabel.dice.query.oracle`, not a projection. If the graph and the propositions disagree, the
propositions win. Since 0.5.0 `ProjectionLineageStaleCascade` also treats `QUARANTINED` as
terminal, so a drift quarantine cascades to projection records.

## Step 9 - Maintenance

```java
var orchestrator = MemoryMaintenanceOrchestrator
    .withRepository(propositionRepository)
    .withConsolidator(new DefaultMemoryConsolidator())
    .withAbstractor(LlmPropositionAbstractor.withLlm(llm).withAi(ai))
    .withRetireBelow(0.1);
MaintenanceResult result = orchestrator.maintain(contextId, sessionPropositions);
```

Options: `withAbstractionThreshold` (default 5), `withAbstractionTargetCount` (default 3),
`withRetireDecayK` (default 2.0). For scheduled hygiene prefer the threshold-gated dream loop -
`DefaultDreamLoopOrchestrator`, returning a `DreamLoopReport` - over
`DefaultMemoryMaintenanceOrchestrator`, kept for compatibility. Both live in
`com.embabel.dice.projection.memory`; the consolidation passes they compose
(`SessionConsolidationPass`, `AbstractionPass`, `ContradictionResolutionPass`, `DecaySweepPass`)
are under `com.embabel.dice.operations.consolidation`. For transaction-time history ("what did we
believe when") and SQLite world progression, see `references/audit-history.md` (EXPERIMENTAL).

## Step 10 - Expose DICE over MCP

Step 10 (expose DICE over MCP: `dice-starter-mcp` or the manual pair, the four tools dice_recall /
dice_list / dice_store / dice_get, gates and security notes) moved to `references/mcp-exposure.md`.

## Step 11 - Metamodel versioning and schema governance (EXPERIMENTAL)

Step 11 (`MetamodelVersion` stamping, `DeclaredSchema`, declared renames, drift checks with
`DriftReport`, quarantine via `PropositionStatus.QUARANTINED` + `DriftSweepCapable`, the
`embabel.dice.metamodel` autoconfiguration, and the `/api/v1/metamodel` governance surface) moved
to `references/metamodel.md`. Nothing in that subsystem runs by itself: a check happens when the
application calls `DriftCheckRunner.run()`, quarantine when it calls `DriftSweepCapable.sweep`.

## Annotation Surface - only two DICE annotations exist

`annotation class MetamodelDsl` (`MetamodelDsl.kt`, `@DslMarker` +
`@Target(AnnotationTarget.CLASS)`) and, as *usage*, `@VectorIndex` on `PropositionNode.embedding`
(fixes the vector index label, property, name and similarity as constants on
`DrivinePropositionRepository` - not configurable). Everything else that looks like a DICE annotation
is inherited: `@LlmTool` / `@LlmTool.Param` (on `DiceMcpTools`, `GovernanceTools`,
`DiscoveryTools`, `GraphQueryTools`, `EntityResolutionTools`, `PrologTools`) and `@ApiStatus`
(JetBrains), plus the Spring pair `@ConfigurationProperties` / `@AutoConfiguration`. Do not present
a broad DICE annotation set; `@Agent` / `@Action` / `@State` / `@Tool` belong to the
`embabel-agent` skill.

## Examples

**"Persist chat history as queryable knowledge."** Step 1 -> `dice-starter` (or `-neo4j`/`-sqlite`),
Step 7 -> the Memory facade, Step 8 -> a rebuildable projection for the read side; never
hand-edit the store.

**"Expose DICE tools over MCP."** Step 10 -> `dice-starter-mcp` resolves the pair
(`dice-mcp-autoconfigure` + `embabel-agent-starter-mcpserver`); Step 11 (governance) is
EXPERIMENTAL - flag that to the user before recommending it.

**"Store facts in a local file, no server."** Step 1 -> `dice-starter-sqlite` + a `SQLITE` entry
under `database.datasources`. Pre-0.8.0 Drivine SQLite files need the store layout 2 migration
before 0.5.0 will open them.

**"The README shows a pipeline builder class."** `references/upstream-state.md` -> the pipeline is
immutable with static factories; `LlmPropositionExtractor.builder(llm)` is the one Java-nameable
builder (0.5.0). If a README conflicts with the pinned version, the pin wins.

## Common Pitfalls

1. **Writing `-SNAPSHOT` coordinates or the Artifactory snapshot repo** - 0.5.0 is released on
   Maven Central; use the BOM + starter, no snapshot repo. (The 0.2.0-era README was stale on both
   groupId and version; at 0.5.0 it is correct - still verify against `pom.xml`/Central.)
2. **Inventing `embabel-dice-*` artifactIds** - use the real module and starter names.
3. **Reusing the old `dice.memory.*` / `dice.resolver.*` YAML** - no such prefix exists; the 0.5/10
   defaults are `embabel.dice.mcp.*`.
4. **Setting `embabel.dice.store.type`** - deprecated since 0.5.0; pick the backend by starter
   classpath + data source.
5. **"Unifying" `dice.security.api-key` under `embabel.dice.`** - upstream really does split it.
6. **Importing `DataDictionary` / `ContextId` from a `dice` package** - they are
   `com.embabel.agent.core.*`.
7. **`PropositionPipeline.builder()`** - use `PropositionPipeline.withExtractor(...)` and reassign;
   the pipeline is immutable.
8. **Writing `SchemaAdherence.LOOSE`** - the values are `STRICT` / `DEFAULT` / `RELAXED`.
9. **Skipping `persist()`** - the pipeline returns unsaved results by design.
10. **`PropositionQuery.create()`** - does not exist; always scope by context.
11. **Assuming vector/graph/temporal capability** - `StoreCapabilities.find` / `instanceof` first.
12. **A `VectorSearchRequest` without a context** - throws since 0.5.0; use scoped reads for
    several contexts.
13. **Expecting person-name rules on every entity** - since 0.5.0 they apply only to
    `Person`-labelled entities; `forEveryName()` to migrate.
14. **`memory.toolObject()`** - removed in embabel-agent 1.5.4; `promptRunner.withReference(memory)`.
15. **Turning on `dice_store` without saying what it costs** - empty mentions, no provenance.
16. **Presenting metamodel/governance, scoped reads, evidence or audit history as stable** - all
    EXPERIMENTAL; nothing there is guaranteed before 1.0.

## When NOT to Use

- Authoring agents, actions, goals, planners, providers, `@Agent`/`@Action`/`@State`/`@Tool`, or
  publishing an agent as an MCP server - use the `embabel-agent` skill. DICE only consumes it.
- Neo4j object mapping, `@Node`/`@Relationship` entities, Cypher repositories - `embabel-drivine4j`.
- Generic RAG over documents with no proposition store, or plain vector search - use a vector store
  directly; DICE is about the domain model plus the proposition system of record.
- Building DICE itself, or anything in `dice-integration-tests` / `dice-user-guide` /
  `docs/design/` / `examples/` (the last three are not published artifacts).
- Anything you cannot attest from `raw/dice-docs-0.5.0/` - the collected corpus is a selection, so
  absence there is **not** absence from the library. Verify a code-level identifier against
  `src/main` at the tag before adding or dropping it.

## Verification Checklist

- [ ] Coordinates: BOM (`dice-dependencies`) + starter, version `0.5.0` from Central - not
      `-SNAPSHOT`, not the snapshot repo, not an invented artifactId
- [ ] Backend chosen by starter classpath + data source; no `embabel.dice.store.type` in new config
- [ ] Every property key sits under one of the six real prefixes, split preserved
- [ ] No `VectorProjector`/`OracleProjector`/`StrictProjectionPolicy`; `SchemaAdherence` uses
      STRICT / DEFAULT / RELAXED
- [ ] `NameNormalizer` person-rule scope stated when name comparison matters
- [ ] Metamodel/governance, scoped reads, evidence, audit history and source revisions carry the
      EXPERIMENTAL caveat
- [ ] The MCP dependency pair is presented as `dice-starter-mcp` (or the verified manual pair)
- [ ] Drivine upgrade notes surfaced when crossing 0.3.0–0.5.0: `StatelessGraphObjectManager`,
      SQLite layout-2 migration, `@Transactional` now real in `dice-storage`

## References

- `references/upstream-state.md` - version pins, tags, Central state, CHANGELOG reading
- `references/modules.md` - the real module/starter/BOM list and install pattern
- `references/pipeline.md` - pipeline/extractor/reviser shapes, mention grounding, dedup,
  `processText`, `PersistUnit`, Java ergonomics
- `references/entity-resolution.md` - resolver and searcher surface, `NameNormalizer`, tuning
- `references/memory.md` - Memory facade, retriever, `ScopedMemory`, maintenance entry points
- `references/projections.md` - the four projections, policies, storage switch, Drivine upgrade
- `references/scoped-reads.md` - scoped reads, the store contract, backend conformance
- `references/evidence.md` - evidence types, conversion, source revisions
- `references/audit-history.md` - audit history, SQLite world progression
- `references/metamodel.md` - stamping, diffing, drift checks, quarantine, governance surface
- `references/mcp-exposure.md` - the MCP tools, gates and security notes