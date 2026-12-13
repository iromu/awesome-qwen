# StatelessGraphObjectManager -- High-Level Annotated Model API

Grounded at drivine4j v11.0.0 (tag v11.0.0, commit 02d495a; verified against src at the same tree).

## Table of Contents

1. [Overview and the Stateless Contract](#overview-and-the-stateless-contract)
2. [Getting a Manager](#getting-a-manager)
3. [Loading](#loading)
4. [Saving](#saving)
5. [Updating, Creating, Patching](#updating-creating-patching)
6. [Deleting](#deleting)
7. [The Type-Safe DSL](#the-type-safe-dsl)
8. [Grouped Reads](#grouped-reads)
9. [Runtime-Type Relationships (edges)](#runtime-type-relationships-edges)
10. [Annotations and Mapping](#annotations-and-mapping)
11. [Relationship Semantics](#relationship-semantics)
12. [@NodeStamp -- Optimistic Locking](#nodestamp----optimistic-locking)
13. [Legacy GraphObjectManager (deprecated)](#legacy-graphobjectmanager-deprecated)
14. [Pitfalls](#pitfalls)

## Overview and the Stateless Contract

`StatelessGraphObjectManager` is the high-level API: annotated models in, generated Cypher out, type-safe
DSL for filtering and ordering. **It keeps no state between calls.** What a load returns is what the
store holds; what a save writes depends only on the object and the arguments you pass. It replaces the
session-tracking `GraphObjectManager`, which is deprecated (section 13).

`StatelessGraphObjectManager` implements `GraphObjectOperations` (the interface both managers share for
loading, querying and deleting). Saving is NOT on that interface: `save`, `saveAll`, `update`, `create`,
`patch` and `patchAll` are on `StatelessGraphObjectManager` itself, so code that saves depends on the
class.

## Getting a Manager

```kotlin
@Bean
fun graphObjectManager(factory: GraphObjectManagerFactory): StatelessGraphObjectManager = factory.stateless()
```

`GraphObjectManagerFactory` (in `org.drivine.manager`; the Spring Boot starter provides it) hands out
one manager per database and `PersistenceManagerType`:

```kotlin
fun stateless(database: String = "default", type: PersistenceManagerType = PersistenceManagerType.DELEGATING): StatelessGraphObjectManager
fun get(database: String = "default", type: PersistenceManagerType = PersistenceManagerType.DELEGATING): GraphObjectManager   // @Deprecated
```

Both can share a database. The factory applies its `indexAdvice` policy to every manager it creates.

## Loading

All on `GraphObjectOperations`, so identical on either manager:

```kotlin
graphObjectManager.loadAll<PersonCareer>()                       // reified (codegen extension) or (View::class.java)
graphObjectManager.loadAll<View>(class, "n.state = 'open'")      // Java-friendly where-clause string
graphObjectManager.loadAll<View>(class, QueryDsl.INSTANCE) { where { ... } }   // DSL
graphObjectManager.load<View>(uuid)                              // by id, null when absent
graphObjectManager.loadOrThrow<View>(uuid)                       // reified extension, throws when absent
graphObjectManager.count<View>()                                 // Long; 3 overloads: reified, (class), (class, whereClause), (class, queryObject) { }
```

- **Id matching**: on every store the id's text is read as the `@NodeId` field's type first — `load<Order>("5")`
  finds a `Long` id of 5, `"2024-01-02"` a `LocalDate` id. Text that is not a value of the type finds
  nothing. A load refuses (by name, `IllegalArgumentException`) a node whose stored id kind does not
  match the declared field on Oracle/Postgres/SQLite temporal ids; declare `Any` to accept anything.
- **`count` is consistent with `loadAll`**: a `@GraphView` counts only roots satisfying the view's
  *required* relationships (non-nullable, non-collection `@GraphRelationship`s); a `@NodeFragment` is a
  straight node count of its labels. Where-clause aliases: `n` for fragments, the root fragment field
  name for views.
- **`loadNearest`** (vector ANN) and **`loadMatching`** (full-text) return `List<Scored<T>>`, where
  `Scored<out T>(value, score)` normalizes to similarity in `[0, 1]` — `(1 + cos) / 2` for cosine,
  `1 / (1 + d²)` for Euclidean — the same on every store. `topK` is the index's `k`, applied
  post-filter, so results may be fewer than `topK`; `searchK` widens the search beam;
  `threshold` floors similarity. `loadNearestAmong` batch-answers "nearest within this id set".
  Index declaration is `@VectorIndex` / `@FullTextIndex` (see the schema-and-search reference).

## Saving

```kotlin
graphObjectManager.save(view)                                              // every non-null field; relationships are ADDED, never removed
graphObjectManager.save(view, Replace(IssueView::assignedTo))              // this field's list is the whole list
graphObjectManager.save(view, Replace.all())                               // every relationship field's list is the whole list
graphObjectManager.save(chunk, except = setOf(Chunk::embedding))           // write everything but these
graphObjectManager.save(person, only = setOf(Person::name))                // write just these
graphObjectManager.save(edited, from = loaded)                             // checked against the object as it was loaded
graphObjectManager.saveAll(views)                                          // batch; one transaction
```

Kotlin signature: `save(obj, relationships: RelationshipWrite = Add, nullPolicy: NullPolicy = NullPolicy.IGNORE,
only: Set<KProperty1<*, *>> = emptySet(), except: Set<KProperty1<*, *>> = emptySet(), from: T? = null)`.
From Java use `saveFields(...)` with field names as strings (`Add.INSTANCE`, `Replace.of(Set.of("assignedTo"))`),
plus `saveAllFields`, `patchAllFields`, and `save(obj, from)`.

- **A save is one Cypher statement** (root + dropped relationships + related nodes): applied whole or
  not at all, with or without a transaction, on Neo4j, FalkorDB and Memgraph.
- **`save` returns the saved object carrying the stamps the save left** (`@NodeStamp`, section 12). Use
  the returned object from then on — the one you passed may be stale. Kotlin data classes come back as
  copies; settable objects (Java) get stamps in place.
- **Relationships**: a save adds and removes none. `Replace(View::field)` makes the named field's list
  authoritative (a field removes only what it loads: same type+direction, target labels).
  `Replace(vararg fields, removedTargets = RemovedTargets.KEEP)`; `RemovedTargets.DELETE_UNREFERENCED`
  also deletes a removed target nothing else refers to the way the field did. `Replace.all()` covers
  every relationship field of the view itself and is refused for an object with a null stamp.
  A nested view's lists only add.
- **`only`/`except`** name fields of the object (for a view, of its root); give one or the other.
  A view's relationships are written whatever they name.
- **`from`** = the object as loaded, when saving a changed copy: the save is checked against `from`'s
  stamp (and on Neo4j, against each field of `from`'s root).
- **`NullPolicy`**: `IGNORE` (default) — merge-patch, nulls left untouched (a partial object can never
  destroy data, including `@VectorIndex` embeddings); `CLEAR` — object authoritative, nulls clear.
  The policy governs the root; a related node is written as under `IGNORE`. Under `CLEAR`, a
  `@PropertyBag` drops keys absent from the map (the bag's held keys are read first, one extra
  statement).
- **`saveAll`**: one transaction (joins an ambient one). A batch of plain fragments collapses into
  chunked `UNWIND … MERGE` statements (≤ 1,000 per statement on Neo4j/FalkorDB/Memgraph); a view is a
  statement of its own. A batch that only adds does not check stamps. `Replace` applies to views only.

## Updating, Creating, Patching

```kotlin
graphObjectManager.update<Person>(id) { it.copy(name = "Ada") }   // load, change, save only what differs; null when no node
graphObjectManager.create(person)                                 // make the node ONLY if absent; null when a node has the id
graphObjectManager.patch<SessionData>(sessionId) {                 // conditional write by id, one statement, node not loaded
    fields { query.lastActivityAt setTo activityAt }
    where { anyOf { query.lastActivityAt.isNull(); query.lastActivityAt lt activityAt } }
}                                                                  // returns PatchResult(found, applied, changed)
graphObjectManager.patchAll(embedded, only = setOf(MessageData::embedding))   // batch patch; only/except REQUIRED
```

- `update` needs a `@NodeStamp` field to notice other writers; three attempts by default
  (`attempts` parameter), then `StaleObjectException`. It never makes a node. The id is `String` or `UUID`.
- `create` refuses an object that already carries a stamp. On concurrent engines, a uniqueness
  constraint on the id prevents duplicate creation. No `createAll`.
- `patch`/`patchAll` write named fields of nodes that are there; they check no stamp and hand none
  back, but a patched node gets a new stamp. `patchAll` requires `only` or `except`; the id, stamp,
  `@PropertyBag`, `@NodeLabels` and related-node fields cannot be named.

## Deleting

```kotlin
graphObjectManager.delete<Person>(uuid)                            // DETACH DELETE: node + its relationships; targets survive
graphObjectManager.delete<SessionView>(sessionId, CascadeType.DELETE_ORPHAN)   // + nodes in the view nothing outside needs
graphObjectManager.delete<SessionView>(sessionId, CascadeType.DELETE_ALL)      // + every node in the view
graphObjectManager.deleteAll<Issue>("n.state = 'closed'")
graphObjectManager.deleteAll<View> { where { issue.state eq "closed" } }
```

Cascade as a **call argument**, on either manager, for `delete`/`deleteAll` only:
`CascadeType` = `NONE` (default) | `DELETE_ALL` | `DELETE_ORPHAN` | `PRESERVE`. The cascade follows
the view's declared relationships through nested views; a node outside the view is never deleted.
`DELETE_ORPHAN` is not available on Memgraph. `PRESERVE` is meaningful only on a legacy-manager save;
a delete treats it as `NONE`.

## The Type-Safe DSL

Codegen emits a `<Fragment>QueryDsl` + `INSTANCE` for every `@NodeFragment` and for every `@GraphView`,
plus reified extensions on `GraphObjectOperations` (`loadAll<T> { }`, `count<T> { }`, `deleteAll<T> { }`,
`loadNearest<T>(...) { }` for `@VectorIndex` views). Extensions are emitted for **root** fragments only
(no generated `@NodeFragment` supertype); every fragment still gets its `QueryDsl` class.

```kotlin
import org.drivine.query.dsl.query          // the `query` receiver; do NOT import where/eq/etc.

graphObjectManager.loadAll<PersonCareer> {
    where { person.bio contains "Lead" }    // root field name; fragments use query.<field>
    orderBy { person.name.asc() }
    limit(20)
}
```

- **Operators**: `eq` `neq` `gt` `gte` `lt` `lte` `in`/`inList` `notIn` `hasItem` (caller value in a
  **list-valued** property; `ComparisonOperator.HAS_ELEMENT` is its twin); string `contains`
  `startsWith` `endsWith` `matches` (regex — **not on FalkorDB**) `containsIgnoreCase` `eqIgnoreCase`;
  `isNull()` `isNotNull()`.
- **Structure**: `anyOf { }`, `not { }`, `instanceOf<T>()` (node carries **all** of type T's labels),
  `hasAnyLabel("A", "B")` (any of), `depth("subLocations", 5)` (override a recursive field's `maxDepth`).
- **Quantifiers** over to-many relationships: `mentions.any { resolvedId eq entityId }`,
  `mentions.none { ... }` — correlated conditions inside one block test a single related element;
  multiple `any{}` AND together.
- **Ordering**: `asc()`/`desc()` inside `orderBy { }`, plus `.nullsLast()`/`.nullsFirst()`;
  nested-collection sorts by full path (`assignedTo.name.asc()`, `raisedBy.worksFor.name.desc()`).
  Expression ordering (arithmetic, `exp`, `floor`, `coalesce`, `case`, opt-in `epochSeconds` with
  `@OptIn(TemporalOrder::class)`) is supported; expression orders are refused under `seek`.
  Recursive collections cannot be sorted in the query (`UnsupportedOperationException`) — use `@SortedBy`.
- **Pagination**: `limit(n)`/`skip(n)` pushed into Cypher (`$_limit`/`$_skip`); `seek { }` for keyset
  pagination — properties must match the root `orderBy` order, end with a unique key, sort keys must be
  non-null, and `@RangeIndex` mirroring the cursor is what makes it cheap (Drivine warns via
  `indexAdvice` = `WARN` | `FAIL` | `OFF`, per manager property or `graphObjectManager.indexAdvice = ...`).
  `seek` rejects `skip` and use with `count`/`deleteAll`/`loadNearest`/`loadMatching`.
- **Sealed-hierarchy rule** (0.0.67): reified `loadAll<Sub> { }` on a sealed subtype resolves to the
  BASE extension — `query` is the base DSL. Filtering by a subtype's own property requires the explicit
  3-arg form `loadAll(Sub::class.java, SubQueryDsl.INSTANCE) { where { ... } }`.
- **Dynamic/runtime-key predicates** (values still bind as parameters; non-identifier keys are
  backtick-quoted):

```kotlin
where {
    query.property("metadata.source") eq "wiki"                            // stored path
    query.field("source") eq "wiki"                                        // resolves via @GraphProperty/@PropertyBag
    query.predicate("metadata.tags", ComparisonOperator.HAS_ELEMENT, "kotlin")
    query.predicateOn("sectionId", ComparisonOperator.EQUALS, "s1")        // resolving, programmatic
}
```

  `field`/`predicateOn` resolve a logical key through the generated DSL's `ResolvableNodeReference`
  (`fieldKeyPaths` + `bagPrefixes`); an unresolvable key throws `IllegalArgumentException` — zero or
  multiple bags never guess. `query.<kotlinFieldName>` — never the `@GraphProperty` on-disk name.

## Grouped Reads

`graphObjectManager.groups` groups a fragment's nodes by a key with counts/sums/rankings, in one
statement on every engine (both managers have it):

```kotlin
val votes: Map<String, Long> = graphObjectManager.groups.countBy(FeedbackData::page)

val ratings: List<PageVotes> = graphObjectManager.groups.load<FeedbackData, _> {
    where { query.createdAt gte march }                 // which nodes are read
    val page  = key(query.page)                         // group key (keyOrNull for nullable)
    val votes = count()
    val likes = count { query.helpful eq true }         // per-number filter
    having { votes gte 3 }                              // which groups return
    orderBy { votes.desc() }
    limit(10)
    rows { PageVotes(it[page], it[votes], it[likes]) }  // REQUIRED last line
}
```

`sum`/`avg`/`min`/`max` take a filter block too. `key(path<N>(hops...))` groups by a reached node.
The mistake to avoid: a per-count condition moved up into `where` — `votes` then counts only the
filtered nodes. Refused: no `key`, a `@GraphView` as source, nullable `key`, list-valued `key`.

## Runtime-Type Relationships (edges)

When relationship types are data, not model: `graphObjectManager.edges` between stored nodes named by
`nodeRef<T>(id, label...)`:

```kotlin
graphObjectManager.edges.relate(lyre, ada, type = "OWNED_BY", properties = mapOf("since" to 1990))  // RelateMode.MERGE default
graphObjectManager.edges.loadRelated<PersonNode>(lyre, "OWNED_BY", Direction.OUTGOING)
graphObjectManager.edges.unrelate(lyre, ada, "PLAYED_BY")
graphObjectManager.edges.unrelateAll(lyre, "OWNED_BY")
```

Both ends are matched, never created (`relate` returns false if either is absent). `relate`/`unrelate`
give both ends a new relationship token when they change something, so a `Replace` from an older load
is refused.

## Annotations and Mapping

| Annotation | Attributes (verified in src) | Role |
|---|---|---|
| `@NodeFragment` | `labels: Array<String> = []`, `nodeIdIndex: Boolean = true` | maps a node; first label is primary. `nodeIdIndex=false` opts out of the automatic range index over `@NodeId` |
| `@NodeId` | none | identity property (MERGE key, load WHERE). On property or getter (`@get:NodeId`) |
| `@GraphView` | none | composes fragments into one query result |
| `@Root` | none | the query's starting fragment (exactly one) |
| `@GraphRelationship` | `type: String`, `direction: Direction = OUTGOING`, `maxDepth: Int = 1` | a single-hop edge. **No cascade attribute** — cascade is a delete call argument; saves use `Replace` |
| `@RelationshipFragment` | none | properties carried by the edge itself, with the target as a field |
| `@GraphPath` | `hops: Array<Hop>` | multi-hop traversal, projects only the final node |
| `Hop` | `type`, `direction = OUTGOING`, `label = ""`, `orderBy = ""`, `ascending = true` | one path segment; `orderBy` names a property of the reached node to order targets by |
| `@Count` | `type: String`, `direction = OUTGOING` | per-root scalar count (shorthand for `@Aggregate(COUNT, ...)`) |
| `@Aggregate` | function (`AggregateFunction`), `type`, `property` | per-root SUM/AVG/MIN/MAX of a numeric property |
| `@ReadOnly` | none | field loaded and never written; naming it in `Replace` is an error |
| `@SortedBy` | property path, `ascending = true` | client-side sort of a projected collection (dot paths, nulls last) |
| `@NodeStamp` | none | nullable `String` field; optimistic-lock token (section 12). On `@NodeFragment` only |
| `@Default` | none | missing/null loads as the declared constructor default |
| `@EmptyWhenAbsent` | none | missing/null collection/map loads as empty (the Java-record tool) |
| `@GraphProperty` | `value: String` | on-disk property name override; the Kotlin field name stays the code/DSL identity |
| `@PropertyBag` | `prefix = ""`, `delimiter = "."`, `flat = false` | `Map<String, Any?>` as flat prefixed properties (real, filterable, indexable). `@CompositeProperty` is an alias. `flat = true` stores bare keys |
| `@NodeLabels` | none | set-valued field mapped to node labels (enum = closed set; `String` = open, recorded under `__drivine.labels.<field>`) |
| `@CaseInsensitive` | none | keeps a lowercased copy under `__drivine.lower.<property>` so `eqIgnoreCase`/`containsIgnoreCase` read a case-insensitive index |
| `@JsonPacked` | none | collection stored as one JSON string (portable answer for engines without list properties, e.g. Neptune) |

### Inherited `@NodeId` rules

`FragmentModel.findNodeIdField` resolves the id from the property itself, its getter, **or the
same-named non-private property/getter on any supertype** (`hasNodeId`; the 0.0.66 fix — Kotlin does
not propagate a getter annotation onto an `override`). Consequences:

- A Kotlin supertype's **private** `@NodeId` is NOT inherited (a private property isn't overridden):
  the subclass has no node id, and Drivine logs a once-per-class warning (`warnOfPrivateNodeId`). Make
  the supertype property protected or public (public, on an interface), or annotate the subclass's own.
- A **Java base class's private `@NodeId` field IS the subclass's id** — the Java-reflection fallback
  walks `declaredFields` including private ones (`findNodeIdFieldJava`).
- Java fragments with an interface-declared id remain unverified (walks superclasses, not interfaces).

## Relationship Semantics

- **Cardinality is the optionality signal**: `T?` optional single (all roots returned, null when
  absent); `T` required single (roots without it are filtered out, and out of `count` — the generated
  Cypher adds `WHERE EXISTS`); `List<T>` always safe (empty list when none).
- **Polymorphic targets** via sealed classes or interfaces with label discrimination: the subtype's
  `@NodeFragment` labels select it on load; supertype labels are inherited at save time (a subtype
  persists with the union of its own + every annotated supertype's labels, de-duplicated). For
  runtime-registered consumers, `PersistenceManager.registerSubtype(base, labels, impl)` configures
  both Drivine and Jackson. Filter with `instanceOf<T>()` in the DSL or by declaring a subtype-typed
  view field.
- **Recursive views**: a self-referential `@GraphView` field with `maxDepth = N` expands N levels
  (nested pattern comprehensions / `-[:REL*1..N]->`); terminal depth gives `[]` / `null`. Cycles
  terminate at `maxDepth`. Override per query with `depth("field", n)`; `where` reaches as deep as the
  DSL. A `maxDepth` > 1 on a `List<Fragment>` field is a multi-hop fragment list: loaded, **never
  written** (read-only like a path), and not sortable in the query.

## @NodeStamp -- Optimistic Locking

Plays JPA `@Version`'s role with a random value instead of a counter. Nullable `String` on a
`@NodeFragment`; refused on views and relationship fragments.

The stamp is two 64-bit random tokens under `__drivine.stamp` (format `dataToken:linksToken`):
the **data token** speaks for properties+labels; the **relationship token** for every relationship at
both ends. Every save compares the data token of a stamped object; a save with `Replace` also compares
the relationship token. A refused save writes nothing and throws `StaleObjectException`
(`deleted`, `foundStamp`, `bySameBatch`, `fieldsDiffer` accessors). `save`/`saveAll`/`create`/`patch`
hand back the stamps they left — use the returned object. Every node a save writes gets a stamp if it
has none; it cannot be turned off. Your own Cypher must mark: `Stamps.setClause("n")` for properties/
labels, `Stamps.linksClause("n")` at relationship ends (from `org.drivine.cypher.store.Stamps`, shared
across the Drivine libraries). Unmarked writes are not noticed.

## Legacy GraphObjectManager (deprecated)

`GraphObjectManager` (obtained via the deprecated `factory.get()`) keeps a **session snapshot** of
every object it loads or saves, and its `save` writes only what differs from the snapshot — which is
what the manager last saw, not what the store holds. That is why it is deprecated: a node changed or
deleted elsewhere gets a partial save, and whether a save was correct depended on invisible session
state. It also stamps what it changes but checks no stamp, and its `save`/`saveAll` are Cypher-only
(throw `UnsupportedOperationException` on Oracle).

Its save surface (legacy only): `save(obj, cascade: CascadeType = NONE, nullPolicy = IGNORE)` and
`saveAll(objs, cascade, nullPolicy)`; dirty-only writes are automatic for loaded objects.

Migration (docs/15 upstream): load/query/delete are unchanged (`GraphObjectOperations`); saving changes:

| Legacy `GraphObjectManager` | `StatelessGraphObjectManager` |
|---|---|
| `factory.get()` | `factory.stateless()` |
| load, change a field, `save` | `update(id) { it.copy(...) }`, or `save` of the loaded object |
| load, drop a list item, `save` | `update(id) { ... }`, or `save(obj, Replace(View::field))` |
| `save(obj, CascadeType.DELETE_ORPHAN)` | `save(obj, Replace(View::a, ..., removedTargets = RemovedTargets.DELETE_UNREFERENCED))` |
| `save(obj, CascadeType.PRESERVE)` | `save(obj)` |
| `save(obj, CascadeType.DELETE_ALL)` | **no equivalent** — `Replace` to drop the relationships, then `delete` the nodes |
| `clearSession()` | not needed |

Data saved before 0.1.0 (docs/0.1.0 upstream): a view save of that era wrote `INCOMING` relationships
from root to target (wrong way, unloaded by the field), wrote `@GraphPath` fields and multi-hop lists
as direct relationships. Repair tools (graph engines only): `RelationshipDirectionRepair`
(`report`/`unexamined`/`repair`, refused inside a transaction, `force = true` for ambiguous findings)
and `PathRelationshipReport` (`report`/`reportSeveralHopLists`). Upstream docs:
`docs/legacy-graph-object-manager.md` keeps the full legacy documentation.

## Pitfalls

| Trap | Reality |
|---|---|
| Expecting `save` to remove dropped relationships | A stateless `save` adds and removes none — name the fields in `Replace` (or use `update`) |
| Reusing the object you passed to `save` afterwards | `save` returns the object carrying the new stamps; the input may be stale |
| `CascadeType.DELETE_ALL` on a stateless save | It does not exist there; only on `delete`, and on legacy-manager saves |
| `loadAll<Sub> { where { query.subProp ... } }` on a sealed subtype | Resolves to the BASE DSL — `subProp` won't compile; use `loadAll(Sub::class.java, SubQueryDsl.INSTANCE) { }` |
| Importing `where`/`eq` | Not top-level imports — import `org.drivine.query.dsl.query` only (plus `instanceOf` if used) |
| Filtering by `@GraphProperty` on-disk name in the DSL | `query.<kotlinFieldName>`; on-disk names are mapped for you |
| Private `@NodeId` on a Kotlin supertype | NOT inherited; subclass gets no id + a warning. Java base-class private field IS inherited |
| Moving a `count { }` condition into `where` in a grouped read | `where` filters nodes before grouping; `count { }` filters only that number |
| Sorting a recursive collection in the query | Refused (`UnsupportedOperationException`) — use `@SortedBy` |
| Ordering/paging a view on a root property it does not project | Refused with `IllegalArgumentException` — declare the field on the root fragment |
| Expecting `seek` on `count`/`deleteAll`/`loadNearest` | Rejected loudly; keyset paging is load-only |
| Treating `loadNearest` `topK` as a guaranteed result count | It is the index's `k`, pre-filter; raise `searchK`/`topK`, or use `partitionLabel` |
| Writing your own Cypher without `Stamps.setClause`/`linksClause` | The write is invisible to stamp checks; a later checked save overwrites it |
| Assuming `@NodeStamp` protects related nodes | Only the root is checked; related nodes are written unchecked (`update` narrows what changes) |

## See Also

- [SKILL.md](../SKILL.md) -- setup, version pinning, API choice
- [PersistenceManager reference](persistence-manager.md) -- manual Cypher
- [Schema and search reference](schema-and-search.md) -- indexes, `loadNearest`, `loadMatching`, `seek`
- [Multi-database reference](multi-db.md) -- engines and dialects