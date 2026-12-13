# DICE Entity Resolution — Reference Guide

Entity resolution maps mentions to canonical entities in the knowledge graph, preventing duplicate entities for the same real-world thing.

## Table of Contents

- [Entity Resolver Types](#entity-resolver-types)
- [Escalating Entity Resolver](#escalating-entity-resolver)
- [Candidate Searchers](#candidate-searchers)
- [Name comparison — `NameNormalizer` (0.5.0)](#name-comparison--name-normalizer-050)
- [Resolution Outcomes](#resolution-outcomes)
- [Entity Resolution Service](#entity-resolution-service)
- [Configuration](#configuration)

## Entity Resolver Types

| Resolver | Strategy | When to Use |
|----------|----------|-------------|
| `EscalatingEntityResolver` | Heuristics → LLM bakeoff | **Recommended** — best accuracy with performance tradeoff |
| `InMemoryEntityResolver` | Exact/normalized name match | Simple cases, no LLM dependency |
| `LlmCandidateBakeoff` | LLM-powered candidate selection | Fallback when heuristics fail |

## Escalating Entity Resolver

Recommended resolver — uses heuristics first, falls back to LLM bakeoff for ambiguous cases.

`EscalatingEntityResolver` climbs a ladder and stops at the cheapest rung that works; the rung it
stopped at comes back as a `ResolutionLevel`:

| Level | How it matches | LLM call |
|---|---|---|
| `EXACT_MATCH` | Exact name match against the repository | No |
| `HEURISTIC_MATCH` | Normalised name, then fuzzy and partial name matching | No |
| `EMBEDDING_MATCH` | High-confidence embedding similarity | No |
| `LLM_VERIFICATION` | One candidate, verified yes/no by an LLM | Yes |
| `LLM_BAKEOFF` | Several candidates, an LLM picks the best | Yes |
| `NO_MATCH` | Nothing matched at any level | — |

Each attempt returns a `LevelResult` carrying the level, the resolution, a confidence, and how many
candidates were considered — that is what you look at when tuning.

Construction is a static factory, **not** a builder chain. At 0.5.0 both factories are
`@JvmStatic @JvmOverloads` and take the repository as `NamedEntityDataRepository` (verified in
`EscalatingEntityResolver.kt`):

```java
// Full chain, including the vector searcher. Bakeoff optional - null mints a new entity.
var resolver = EscalatingEntityResolver.create(entityRepository, candidateBakeoff);
var noMint   = EscalatingEntityResolver.create(entityRepository);          // 0.5.0 single-arg form

// Same, minus the vector searcher — for stores with no vector index.
var resolver = EscalatingEntityResolver.withoutVector(entityRepository, candidateBakeoff);
var noVec    = EscalatingEntityResolver.withoutVector(entityRepository);    // 0.5.0 single-arg form
```

Passing `null` for the bake-off (or omitting it) means ambiguous cases mint a new entity rather
than asking an LLM. To stop unresolved mentions being invented at all, use
`context.withMintNewEntities(false)` — they are then vetoed rather than minted.

Both factories assemble `DefaultCandidateSearchers.create(repository)` /
`.withoutVector(repository)`, which at 0.5.0 also take a `NameNormalizer` as a second argument
(defaults to the standard normalizer - see below).

> Earlier revisions of this guide showed `EscalatingEntityResolver.builder()…build()`, a
> `withCandidateSearchers(List.of(...))` wither, and an `EntityRepository` parameter **type**. None of
> those are attested: there is no builder form and no `withCandidateSearchers` wither, and
> `entityRepository` is upstream's *variable name*, not a verified type — so take the parameter type
> from the shipped factory rather than assuming one. `withPromptMode` is likewise unattested, though
> `PromptMode.COMPACT` itself appears in the corpus.

**Resolution flow:**
1. **Exact match** — check by entity ID / exact name
2. **Normalized name match** — check by normalized name (lowercase, trimmed)
3. **Fuzzy match** — check by Levenshtein distance
4. **Embedding match** — vector similarity, no LLM
5. **LLM verification / bakeoff** — only if no cheaper rung matched

## Candidate Searchers

DICE provides multiple candidate searchers for entity resolution:

| Searcher | Strategy | Example |
|----------|----------|---------|
| `ByIdCandidateSearcher` | Exact ID match | `"alice-123"` → entity with ID `alice-123` |
| `ByExactNameCandidateSearcher` | Exact name match | `"Alice Smith"` → entity named exactly `"Alice Smith"` |
| `NormalizedNameCandidateSearcher` | Normalized name match | `"  ALICE SMITH  "` → entity named `"Alice Smith"` |
| `PartialNameCandidateSearcher` | Partial name match | `"Alice"` → entity named `"Alice Smith"` |
| `FuzzyNameCandidateSearcher` | Fuzzy name match (Levenshtein) | `"Alic Smith"` → entity named `"Alice Smith"` |
| `VectorCandidateSearcher` | Vector similarity | Embedding-based matching |
| `AgenticCandidateSearcher` | LLM-powered candidate selection | Complex disambiguation |

### Configuring Candidate Searchers

```java
// The chain above is what `create(...)` assembles for you; there is no public
// wither to hand it a list yourself.
var resolver = EscalatingEntityResolver.create(entityRepository, candidateBakeoff);
```

The searcher class names in the table are attested, but the assembly shown in earlier revisions —
`EscalatingEntityResolver.builder().withRepository(...).withCandidateSearchers(List.of(...))…build()` —
is **not**: there is no builder form and no `withCandidateSearchers` wither. Use
`create(...)` / `withoutVector(...)`. At 0.5.0 `NormalizedNameCandidateSearcher` and
`PartialNameCandidateSearcher` gained Java constructors for their shorter argument lists, so
direct construction is documented - but the chain factories remain the recommended route.

A searcher whose store call fails logs a warning naming the search and the exception class (the
searched name/id and the stack trace stay at debug); `DefaultGroundingResolver` does the same for a
failed lookup. It still returns no candidates and resolution carries on - before 0.5.0 a store
outage showed up as mentions resolving to new entities with nothing in the log.

## Name comparison — `NameNormalizer` (0.5.0)

Entity names are compared through a `NameNormalizer`, and the standard one
(`PersonNameNormalizer`) applies its person rules **only to entities labelled `Person`**:

| Normalizer | Behaviour |
|---|---|
| `PersonNameNormalizer.english()` | strips leading English titles, trailing generational suffixes, single-letter middle initials; turns "Last, First" around; recognizes letters and whitespace in any script ("José M García" compares as "José García") |
| `PersonNameNormalizer.english().withTitles("Herr", "Frau")` | custom title set (Java chain; Kotlin: `PersonNameNormalizer { titles("Herr", "Frau") }`) |
| `PersonNameNormalizer.english().withPersonLabels("Contact")` | other labels that mark a person |
| `PersonNameNormalizer.english().forEveryName()` | **migration from pre-0.5.0 behavior** - person rules applied to every name again |
| `NameNormalizer.whitespaceOnly()` | no language-specific rules, whitespace collapsed only |
| `(name, labels) -> ...` | a lambda is a normalizer |

**Behavioral (0.5.0):** before, *every* name lost titles/suffixes/initials whatever kind of entity
it named - "Series A Round" and "Series B Round" both compared as "Series Round" and could resolve
to one entity, and "Paris, France" compared as "France Paris". Now a name that is not a person's
only has its whitespace collapsed. Each name is normalized with the labels of its own entity: a
mention's type for a mention, the stored labels for a known or stored entity. A name with nothing
left after normalization matches nothing. Stored entities are not changed.

Applies to `NormalizedNameCandidateSearcher`, `PartialNameCandidateSearcher`,
`KnownEntityResolver`, `InMemoryEntityResolver` and `GroundedMentionFilter`. `NormalizedNameCandidateSearcher.normalizeName`
and `DefaultCanonicalNameSelector` still apply the person rules to every name. Set a custom
normalizer per run with `PropositionPipeline.withNameNormalizer`,
`EntityPipeline.withNameNormalizer`, `DefaultCandidateSearchers.create(repository, normalizer)`,
or the `withNameNormalizer` withers on the searchers, `KnownEntityResolver`,
`InMemoryEntityResolver`, `GroundedMentionFilter` and `IncrementalPropositionExtraction`.

## Resolution Outcomes

| Outcome | When | Action |
|---------|------|--------|
| `NewEntity` | No matching entity found | Create new entity in repository |
| `ExistingEntity` | Match found in repository | Use existing entity ID |
| `ReferenceOnlyEntity` | Known entity (e.g., current user) | Use reference, don't create |
| `VetoedEntity` | Non-creatable type, no match | Skip, don't create |

## Entity Resolution Service

Higher-level service for entity assertion processing:

```java
@Bean
EntityResolutionService entityResolutionService(
        EntityResolver entityResolver,
        EntityRepository entityRepository,
        DataDictionary schema) {

    return new EntityResolutionService(entityResolver, entityRepository, schema);
}

// Usage
var result = entityResolutionService.resolve(new EntityAssertionRequest(
    List.of(new EntityAssertion("Alice Smith", List.of("Person", "Engineer"),
        "Senior backend engineer", Map.of("department", "Platform"))),
    List.of(new RelationshipAssertion("Alice Smith", "Acme Corp", "WORKS_AT",
        "Full-time employee since 2020", Map.of("since", 2020)))
));
```

## Configuration

**There is no `dice.resolver.*` configuration block.** An earlier revision of this guide showed
`dice.resolver.in-memory.max-distance-ratio` and `dice.resolver.escalating.heuristic-only` — that
prefix matches nothing upstream and must not be reproduced. Entity-resolution tuning is
**code-side**:

- resolver shape: `EscalatingEntityResolver.create(...)` / `.withoutVector(...)` (with or without
  the LLM bakeoff);
- name comparison: `NameNormalizer` / `PersonNameNormalizer` (see above), wired per run with
  `withNameNormalizer`;
- the pipeline's grounding check: `withMentionGrounding(filter)` /
  `withMentionFilter(filter, RejectedMentionHandling)` (see `pipeline.md`).

The property prefixes DICE actually binds are `embabel.dice.store.*`,
`embabel.dice.collector.*`, `embabel.dice.source-analyzer`, `embabel.dice.mcp.*`,
`embabel.dice.metamodel.*` and `dice.security.api-key.*` - none of them is a resolver switch
(see `upstream-state.md` and the skill's configuration table).

## Common Pitfalls

1. **Not using an entity resolver** — Without resolution, the same entity mentioned differently creates duplicates. Always configure at least `InMemoryEntityResolver`.
2. **Skipping fuzzy matching** — Without fuzzy matching, "Alice Smith" and "Alic Smith" create separate entities. Use `FuzzyNameCandidateSearcher` with appropriate distance thresholds.
3. **Writing a `dice.resolver.*` YAML block** — no such prefix exists; tuning is code-side (see Configuration above).
4. **Assuming person-name rules apply to every entity** — since 0.5.0 they apply only to `Person`-labelled entities. "Series A Round" no longer collapses onto "Series B Round". If your people carry another label, use `withPersonLabels("Contact")`; if you depended on the old behavior, `forEveryName()`.
5. **Using `heuristic-only: true` in production** — this skips the LLM bakeoff, which may miss matches that heuristics can't detect. Only use for performance-critical paths. (There is no such property at 0.5.0 — the equivalent is `create(repository)` with no bakeoff.)
