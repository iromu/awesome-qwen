# Step 11 — Metamodel versioning and schema governance (EXPERIMENTAL)

Shape may change before 1.0; every type in this subsystem is marked `@ApiStatus.Experimental`.
`DeclaredSchema` is declared in **`DeclaredSchemaSource.kt:47`**, not in a `DeclaredSchema.kt` - a
filename search for it returns nothing and wrongly reads as absence. Verified against `v0.5.0`.

## Stamping and the declared-schema contract

```kotlin
val version = MetamodelVersion(dictionary) {
    governedBy("Person", "Company")
    aliases {
        type("Organisation", formerly = setOf("Company"))
        property("Person", "emailAddress", formerly = setOf("email"))
    }
}
val declared = DeclaredSchema(dictionary) { governedBy("Person", "Company") }

// Java / chain form
val v = MetamodelVersion.stamping(dictionary)
    .governedBy(setOf("Person", "Company"))
    .withAliases(aliases)
    .stamp()          // or .declare()
```

Both DSL entries are `@JvmSynthetic operator fun invoke` on the companion, so Java sees only the
chain (`MetamodelVersion.from(dictionary[, selector[, aliases]])`, `DeclaredSchema.from(...)`).
`MetamodelStamping` (reached through `MetamodelVersion.stamping(dictionary)`) carries the
dictionary, governance selector and aliases, and finishes as a stamp (`stamp()`) or a declaration
(`declare()`); every step returns a new one, so a partly built stamping can be finished more than
once. `governedBy` takes a selector, a set of names, or names written out.

Governance is per type and opt-in: adding or reshaping an **un**governed type leaves `contentHash`
untouched, so exploratory types churn without polluting version history.
`hasSameContentAs(other)` compares the hash and ignores `schemaName`; `equals` compares both.
Declared renames (`SchemaAliases`, `SchemaAliases.NONE` for none) persist at both levels and feed
`contentHash`; a declaration states the names a type or property used to go by, so a later
comparison pairs a rename instead of reading it as a removal and an addition. `TypeIdentity` is a
**spec-only** interface (KDoc + contract, nothing implements it) for hosts whose outside systems
spell types their own way.

## Stores

`MetamodelVersionStore` (`saveVersion` / `latestVersion` / `versionHistory`, keyed
`(schemaName, contentHash)`, upsert):

| Store | Where | Notes |
|---|---|---|
| `InMemoryMetamodelVersionStore` | `dice-metamodel` | reference implementation; also implements `SweptBaselineStore` with real swept-state semantics |
| `DrivineMetamodelVersionStore` | `dice-storage` | stamps as `(:MetamodelVersion)` nodes, MERGEd on the natural key; history ordered by a persisted per-schema sequence off a `(:MetamodelSchemaCounter)` node. Hosts must declare three uniqueness constraints: `MetamodelVersion(schemaName, contentHash)`, `MetamodelSchemaCounter(schemaName)`, `MetamodelVersion(schemaName, sequence)` - `MetamodelSchema.specs()` is a superset |
| `InMemoryDriftReportStore` | `dice-metamodel` | drift-log stand-in for tests and demos; replaces a report saved under the same key, applies scope before limit, newest first |
| `DrivineDriftReportStore` | `dice-storage` | `(:MetamodelDriftReport)` nodes MERGEd on `(schemaName, versionHash, capturedAt, contextKey)`, `contextKey` = `global` or `ctx:<id>`; three more constraints (`MetamodelDriftReport(schemaName, versionHash, capturedAt, contextKey)`, `...Counter(schemaName)`, `...Report(schemaName, sequence)`) |

All reads on a `DriftReportStore` are bounded - `driftReports`, `globalDriftReports` and
`driftReportsInContext` each take a `limit` and an optional `since`, with **no default bodies**:
filtering a limited page down to one scope in memory applies the limit before the filter and can
report zero drift while plenty sits in the store.

## Diffing

`MetamodelDiffer` compares two declared stamps -> `MetamodelDiff`, an ordered, canonically sorted
list of sealed `MetamodelChange` entries. Taxonomy: `EntityTypeAdded` / `Removed` / `Modified`,
`RelationshipAdded` / `Removed`, plus `PropertySignatureChanged` (a property kept its name and
changed value type, cardinality, or value-vs-reference kind - a name-only diff reports no change),
`PropertyRenamed`, `EntityTypeRenamed`, `EntityTypeAliasesChanged`, and the contested-rename
reports `AmbiguousEntityTypeRename` / `AmbiguousPropertyRename`. Typed accessors on `MetamodelDiff`
cover every kind (`renamedEntityTypes`, `entityTypeAliasChanges`, `renamedProperties`,
`ambiguousEntityTypeRenames`, `ambiguousPropertyRenames`, `addedRelationships`,
`removedRelationships`, `touchedEntityTypes`).

> **Breaking for external exhaustive `when` expressions:** the sealed taxonomy keeps growing (five
> members arrived in the 0.3.0–0.5.0 window). Keep a `default`/`else` branch.

`StructuralMetamodelDiffer` implements both `MetamodelDiffer` and `DeclaredObservedDiffer`:
deterministic, stateless, no database and no LLM. `diffAgainstObserved` compares a `DeclaredSchema`
against an `ObservedSchema` snapshot of a live graph, separating **drift** (observed but
undeclared, actionable) from **unobserved** (declared but empty, normal). `ObservedSchema` carries
`entityTypeNames`, `mentionTypeNames` and an `entityTypeBasis` (`GRAPH_LABELS` default,
`MENTION_TYPES` for context-scoped observations - compared against declared type names and former
names only, no inherited-label widening). `DeclaredSchema.entityTypeOwnLabels` / `ownLabelOf` fix
the fully-qualified-name vs graph-label mismatch: a declared `com.example.Person` counts as
observed when the graph reports `Person`. `ObservedSchemaSource` is the SPI a backend implements;
`DrivineObservedSchemaSource` takes the snapshot (`db.labels()` / `db.relationshipTypes()` plus
dice's own mention types), subtracts dice's bookkeeping by node shape - the exclusion surface
(`DiceStorageSchema`, `DiceOwnedSchema.of(registered)`, `diceStorageCatalog`) is derived from the
schemas an application registers, so a new dice store takes part by being registered.

## Drift checking - reports and changes nothing

`DriftCheckRunner.run()` declares, stamps, observes, compares and persists a `DriftReport`. It holds
no quarantine policy and no proposition store, so **no path through it can move a proposition**.
`DefaultDriftCheckRunner` stamps the declared version into the `MetamodelVersionStore` on every run
(idempotent upsert) and its constructor takes a **required** `metamodelDiffer` for the
declared-vs-previous comparison.

A report carries both halves: declared-vs-observed drift (`driftedEntityTypes`,
`driftedRelationshipTypes`) **and** `declaredDiff` - how the declaration itself moved since the
last completed sweep, compared against `SweptBaselineStore.sweptVersion`. The second half is what
lets a property removed or narrowed, or a type dropped from the declaration, show up even when the
live graph and the new declaration still agree. `DriftReport.quarantineDiff(declaredVersion)` merges
the two into the exact comparison a sweep evaluates. `hasDrift` keeps its narrow graph-truth
meaning; `hasAnyChange` answers "would a sweep find anything to look at?".

The swept baseline lives on `SweptBaselineStore : MetamodelVersionStore` (`sweptVersion` /
`markSwept`, no default bodies): the host that ran the sweep calls `markSwept` once every context
is reconciled. A store implementing nothing reports `declaredDiff = null` and gets the graph-truth
half alone. `DrivineMetamodelVersionStore` tracks it as `sweptContentHash` on the schema's counter
node, moved only by `markSwept`.

## Quarantine - a hold with an owner

`PropositionStatus` gains **`QUARANTINED`** (an exhaustive `when` over the enum needs a new
branch). A drift sweep moves a stranded proposition there; the reason is stored in
`DriftQuarantineKeys.PREVIOUS_STATUS` (`dice.metamodel.quarantine.previousStatus`) and the
quarantine metadata. Structurally: reads filtering on `ACTIVE` exclude it, `DecayStatusPolicy`
returns `null` for it (so widening `DecaySweepConfig.targetStatuses` cannot lift a hold),
`pruneStale` leaves it alone, contradiction resolution and the abstraction pass read `ACTIVE` and
never reach it, and editing the reason metadata by hand releases nothing.

`DriftSweepCapable` (in `com.embabel.dice.spi`, beside `StatusTransitionPolicy` / `SweepPolicy`)
defines `quarantineCandidates(contextId, mentionTypes, limit, afterId)` - bounded, confined to one
**required** `ContextId`, ordered by proposition id so `afterId` is a usable cursor - plus
`applyQuarantine(decision)`, `releaseFromQuarantine(propositionId)` and a defaulted `sweep()` that
pages through candidates and persists what the policy flags. `MentionTypeDriftQuarantinePolicy`
supplies `candidateMentionTypes(diff)`; `PropositionStoreDriftSweep` is the in-memory reference
implementation over any `PropositionStore`. There is **no Drivine sweep implementation** and
nothing calls a sweep on a timer or from auto-configuration.

Rename-aware matching: a declared rename (`EntityTypeRenamed`, `PropertyRenamed`) never quarantines
on its own; candidate matching goes through former names read off the whole
`MetamodelVersion.entityTypeAliases` map, so a lossy change on a type renamed two stamps ago still
reaches data written under the old name. Four value-type promotions are non-lossy
(`SAFE_TYPE_WIDENINGS`: `int`→`long`, `float`→`double`, `Integer`→`Long`, `Float`→`Double` -
primitive-to-primitive and boxed-to-boxed only; every reversal and every off-list pair stays lossy).

**Release is the only way out**, one proposition at a time: `releaseFromQuarantine` restores the
status the proposition carried before quarantine (from `PREVIOUS_STATUS`, else `ACTIVE`), clears
the quarantine metadata and announces the transition, in one write. Releasing a proposition that
isn't quarantined answers `null`, so releasing twice is safe. `QuarantineDecision` is sealed with
a `Protected` member - keep an `else` branch.

## Auto-configuration and the operator surface

`MetamodelAutoConfiguration` (in `dice-storage-autoconfigure`) registers **only when the
application supplies a `DeclaredSchemaSource` bean**, then wires the loop: version store,
drift-report store, observed-schema source, the two differ roles, quarantine policy, a
`DriftSweepCapable`, the drift runner, and a `SchemaCatalog` carrying the metamodel uniqueness
constraints. Every collaborator is `@ConditionalOnMissingBean`. Settings under
**`embabel.dice.metamodel`** (`MetamodelProperties`): `enabled` (default `true`; `false` removes
the beans in one environment) and `drift.mode` = `off` | `observe` (default `observe`; picks
whether a `DriftCheckRunner` bean is registered). Backend selection follows the store's starter
classpath: under Drivine the graph stores are wired; under in-memory you get the `InMemory` stores,
differ, policy and sweep - and **no** drift log, observed-schema source or runner, because there is
no live graph to observe.

The operator surface (EXPERIMENTAL) is opt-in twice over - a `DeclaredSchemaSource` bean **and**
importing `DiceRestConfiguration`:

- `GovernanceOperationsService` (in `dice`) is the one way in: `latestReports`, `reportsInContext`,
  `currentDeclaredVersion`, `runCheck`, `releaseProposition`. Reads bounded: `limit` defaults 20,
  must be 1..200 (outside answers `400`); `since` takes an ISO-8601 instant. A check's response
  carries both drift sets, `declaredDiff` and the merged `sweepImpact`. A release is scoped by the
  context in its path - a proposition in another context answers `404` untouched.
- `GovernanceController` puts the five operations on HTTP under `/api/v1/metamodel`; it joins
  `DiceRestConfiguration` and switches itself on when the service is there. No auto-configuration
  of its own.
- `GovernanceTools` exposes the same five as `@LlmTool` agent tools - constructed by the host,
  `GovernanceTools.asTools(service)`; no DICE auto-configuration registers a tool bean.

**Nothing runs by itself.** A check happens when the application calls `DriftCheckRunner.run()`;
quarantine happens when the application calls `DriftSweepCapable.sweep` on a diff it decided to act
on. There is no scheduler and no property that makes DICE sweep by itself.

## Attribution

`DiceMetadataKeys.METAMODEL_VERSION` is **removed** (breaking): per-proposition schema version is
answered through the run that produced the proposition (`PRODUCED_BY_RUN`), and the run record
carries the declared schema's content hash resolved from the host's `DeclaredSchemaSource`. Code
holding the old key must migrate to extraction-run queries. Module dependency direction: `dice`
depends on `dice-metamodel` to read a `MetamodelDiff`; `dice-metamodel` is a leaf over the agent
`DataDictionary` with no view of the proposition model - which is the structural half of "a check
changes nothing". The quarantine types live in `com.embabel.dice.spi` (they moved there within the
unreleased window and never shipped under the old package).