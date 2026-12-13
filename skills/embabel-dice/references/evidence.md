# Evidence — what a context-assembling caller receives (EXPERIMENTAL)

Every type in `com.embabel.dice.evidence` is marked `@ApiStatus.Experimental`; shape may change
before 1.0. Verified against `v0.5.0` (`concepts/evidence.adoc` + the package sources). Evidence is
**not** the `Memory` facade: `Memory` is DICE's own single-context recall surface (see `memory.md`);
evidence is the typed payload for a host that assembles model context itself and wants each claim
to arrive with its citation, confidences and the retrievals that found it.

## The pieces

| Part of an `EvidenceItem` | Meaning |
|---|---|
| `text` | The claim. Never blank |
| `citation` | The `Citation`: claim id, context, and the claim's source material (chunk ids, provenance entries and a URI) |
| `confidence` / `effectiveConfidence` | Stored confidence and confidence after decay and validity, 0..1 |
| `status` | The claim's `PropositionStatus` (`ACTIVE`, `SUPERSEDED`, …) |
| `recordedAt` / `revisedAt` | First recording; and the last change of text/mentions/confidence after it (a reviser merge, a reinforcement or a contradiction counts when it changes the confidence; a consolidator merge builds a new claim, which has no revision). Null when no revision is recorded |
| `reinforceCount` | How many times the claim was merged or reinforced; 0 when not known |
| `temporal` | The claim's `TemporalMetadata`: when it holds in the world and which claims it replaces or contradicts. Null when not known; the item keeps its own copy of the id lists |
| `derivedFromIds` / `derivedFrom` | Ids of the stored claims this one was abstracted from (and loaded copies, possibly a subset). Empty for an observation; an item with ids **is** derived |
| `score` | The final ranking score; null when there is none |
| `retrievals` | One `Retrieval` per retriever that found the item, in the order they were added |

```java
EvidenceItem item = EvidenceItem.of("Ada wrote the first program",
        Citation.of("p-17", "support-team"), 0.9)
        .withEffectiveConfidence(0.7)
        .withScore(0.016)
        .withRetrieval(Retrieval.of(RetrieverId.VECTOR).withRank(1).withScore(0.83));
```

Kotlin sets the optional values in a block while the item is built. A `Citation.sameClaimAs`
checks claim id **and context** only - chunk ids, provenance and the URI are left out. A null
element in any list passed to an evidence type throws `IllegalArgumentException` naming the list
and index (`items[1] must not be null`).

## The five kinds

`Evidence` is sealed - a kind added later is a compile error in a `switch`/`when` with no default
branch. `Conflicting` and `Superseded` are both an `Evidence.Disagreement` carrying a
`ConflictType`:

| Kind | When you get it | What it carries |
|---|---|---|
| `Evidence.Recorded` | The search found stored claims, including abstractions | `items`, non-empty |
| `Evidence.Derived` | An `EvidenceProvider` answered a rule or logic query with a conclusion worked out **at lookup time** from stored claims. DICE's converter does not produce it | `conclusion`, `confidence`, `rule` (`DerivationRule.of("prolog").withRuleId(...).withExpression(...)`), `inputIds` (never empty) and `inputs` (set with `withInputs`; each input cites an id in `inputIds`, a subset is accepted) |
| `Evidence.Missing` | Nothing to return, including when every result was filtered out | `searched`: a `Searched` value - the contexts, query and filters that were searched |
| `Evidence.Conflicting` | Two or more claims disagree; no two are the same claim | `items` + `conflictType` = `Contradiction` or `Custom` |
| `Evidence.Superseded` | One claim replaced one or more earlier claims | `current`, `previous` (newest first - `previous.get(0)` is the claim `current` replaced), `conflictType` = `Revision` or `WorldProgression` |

The factories police the split: `Evidence.conflicting` **rejects** `Revision`/`WorldProgression`
and names `Evidence.superseded`; `Evidence.superseded` **rejects** `Contradiction`/`Custom` and
names `Evidence.conflicting`. A custom label does not say which claim holds, so a custom conflict
is `Conflicting`. A pinned original is never replaced, so a `Revision` or `WorldProgression`
against one converts to `Conflicting`.

```java
Evidence.Recorded recorded = Evidence.recorded(List.of(item));
Evidence.Derived derived = Evidence.derived("Ada is a mathematician", 0.8,
        DerivationRule.of("prolog").withRuleId("grandparent").withExpression("grandparent(X, Y)"),
        List.of("p-17")).withInputs(List.of(item));
Evidence.Missing missing = Evidence.missing(Searched.of("support-team"));
Evidence.Conflicting conflicting = Evidence.conflicting(
        List.of(item, other), ConflictType.Contradiction.INSTANCE);
```

## Conversion and the provider SPI

`EvidenceConverter` builds items and evidence from lists of claims, scored hits, a lineage or a
revision contradiction: a stored claim - including an abstraction - always converts to an item, a
rank is the entry's position in the list passed in, and each call reads the clock once.
`EvidenceProvider` is the interface a lookup implements to return `Evidence` - the seam where a
host's retrieval stack (vector, keyword, Prolog, rule engine) meets the typed output.

## Related surfaces

- **Source revisions** (EXPERIMENTAL, same window): `ProvenanceEntry` gained a sixth field
  `sourceRevision` - an opaque provider-defined string naming which version of a source a claim
  was read from; `SourceLocator.key()` is untouched, so one document read at two revisions is one
  source identity. `SourceRevisionRef(sourceKey, sourceRevision)` names one version for queries;
  stores that can answer by revision implement `SourceRevisionQueryCapable`
  (`findBySourceKey`, `findBySourceRevision`, `findRevisionlessBySourceLocator`, each in a
  `ContextId`-typed and a String form). Evidence at two revisions over the same span survives a
  fold as two entries. `SourceIdentityBounds` caps the externally supplied strings that become
  stored identity: `MAX_SOURCE_KEY_LENGTH` 2048, `MAX_SOURCE_REVISION_LENGTH` 1024,
  `MAX_CHUNK_ID_LENGTH` 512, `MAX_CONTENT_HASH_LENGTH` 256 - over the cap, construction throws
  `IllegalArgumentException` naming the limit, before any store is touched.
- **Audit history** (`audit-history.md`) is the transaction-time read side: which claims were
  believed at an instant, and the records behind them.