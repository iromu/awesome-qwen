# Audit history and SQLite world progression (EXPERIMENTAL)

Both surfaces are **experimental** - the API may change before 1.0. Verified against `v0.5.0`
(`features/audit-history.adoc`, `DiceStorageAutoConfiguration.kt`, `SqliteWorldProgression.kt`).
`dice` provides the audit APIs; `dice-storage` persists history on **Neo4j and SQLite**.

## Audit history - transaction time

The application authorizes access to each context and routes **all** proposition writes through the
audited repository. Use the direct manager returned by `PersistenceManagerFactory.get(datasource)`
and the same Spring transaction manager as the proposition repository.

Activation: register the `DiceStorageSchema` returned by `AuditLogSchema.forRegistration()` and add
it to a Drivine `SchemaCatalog` targeted at the proposition datasource; construct a
`DrivineAuditLogStore` and wrap the repository:

```java
var audit = new DrivineAuditLogStore(
        persistenceManagerFactory.get(datasource), transactionManager);
var audited = AuditingPropositionRepository.wrapping(
        repository, audit, attributionProvider, AuditFailurePolicy.FAIL_WRITE,
        repository.auditCanonicalLookup());
```

### Establishing coverage

Fence every writer to the context during cutover. Pause writers that still use the original
repository. Take a complete snapshot **under the audit fence**, including propositions in
non-active states. Resume writes through the audited repository:

```java
audit.duringWrite(contextId, () -> {
    var cutover = Instant.now();
    var snapshot = repository.query(PropositionQuery.againstContext(contextId));
    audit.initializeBaseline(contextId, cutover, snapshot);
    return null;
});
```

Pass an empty snapshot **only** after verifying that the context contains no propositions.

### Reading recorded and historical state

- `history(contextId, propositionId)` - the records of one proposition.
- `beliefSetAsOf(contextId, instant)` - reconstruct the context at any covered instant in
  **transaction time**. Call historical queries **outside** any host transaction for a committed view.
- `asOf(contextId, propositionId, instant)` - one proposition at an instant; `null` when it was absent.
- Replay covers text, lifecycle status, raw confidence, importance, pinning and temporal metadata.
  The live repository provides grounding, provenance and the metadata map for the current
  proposition.
- Historical queries throw `AuditCoverageException` when the requested instant predates the
  baseline, exceeds the observed horizon, or lacks a complete audit trail.

For schema registration and transaction behavior see upstream's
`docs/design/durable-audit-history.md`. Stored JSON compatibility notes live at
`support/compatibility.adoc` ("stored JSON compatibility") in the user guide.

## World progression - valid time on SQLite

`SqliteWorldProgression` records a **confirmed world change with an effective date** - e.g. a
billing event says an account moved from Pro to Basic at midnight. DICE stores Pro as `SUPERSEDED`
with `validTo` set to the effective instant; Basic starts at the same instant and links to Pro in
`supersedes`. Both writes and their audit records commit together.

Set **`embabel.dice.store.world-progression.enabled=true`** on every instance that opens this
SQLite database with the DICE starter. The property is read from the environment by
`DiceStorageAutoConfiguration` (default `false`) and the autoconfiguration **requires** a SQLite
`PersistenceManager` ("World progression requires SQLite"). With custom schema catalogs, omit the
unique constraint on `(contextId, text)` and keep the unique proposition ID. After schema
enforcement, call `enable` before accepting work - the first call removes the legacy text
constraint from an existing database. Schedule that step while writes are stopped and keep a
database backup. Initialize the writer on each instance so ordinary saves resolve returning claims
to the active occurrence. **Upgrade all writers before enabling this policy.**

```java
var progression = SqliteWorldProgression.enable(repository, audit, attributionProvider);
var basic = progression.record(event.id(), currentPro, acceptedBasic, event.effectiveAt());
```

Here `repository` is the SQLite `DrivinePropositionRepository` and `audit` the
`DrivineAuditLogStore` for the same datasource and transaction manager.

Guarantees and refusals: a second delivery of the same event returns the stored successor; a stale
predecessor, a pinned claim, or an event ID reused for another transition **rejects the write**.
Ordinary deduplicating writes still use exact text; when a fact returns, a new occurrence gets its
own ID and an ordinary save of that text attaches to the active occurrence. Keep source
disagreements on the existing revision path; historical `CONTRADICTED` rows stay as recorded.

To roll back to a release that enforces unique text, restore the pre-migration backup or reconcile
repeated occurrences before restoring that constraint.

### Valid time vs transaction time

A change **effective Monday and recorded Wednesday** appears in valid time from Monday and in the
audit timeline from Wednesday. For valid-time reads, open a scoped repository view for the
authorized context (see `scoped-reads.md`), include `ACTIVE` **and** `SUPERSEDED` propositions and
evaluate their validity intervals to select the occurrence for the effective date. For
transaction-time reads, use the complete audit baseline above.

The superseded/supersession kinds surface on the evidence read side as
`Evidence.Superseded` with `conflictType` `Revision` or `WorldProgression` (see `evidence.md`), and
the temporal metadata travels on the proposition (`SqliteMetadataTemporals` preserves it through
SQLite edits).