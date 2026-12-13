Grounded at drivine4j v11.0.0 (tag v11.0.0, commit 02d495a; verified against src at the same tree).

# Java, Setup and Code Generation

## Requirements

| Requirement | Version | Where verified |
|---|---|---|
| Java | 21+ | root `build.gradle` toolchain `JavaLanguageVersion.of(21)`; `docs/02-requirements.md` |
| Kotlin — `PersistenceManager` API | any version | `docs/02-requirements.md` |
| Kotlin — object-manager DSL | 2.2.0+ (needs context parameters) | `docs/02-requirements.md`; `docs/03-installation.md` (KSP plugin `2.2.20-2.0.4`, `kotlin("jvm")` `2.2.0`) |
| `-Xcontext-parameters` | still required for the DSL | root `build.gradle` `freeCompilerArgs.addAll '-Xjsr305=strict', '-Xcontext-parameters'`; `docs/03-installation.md` marks it "Required for context parameters DSL" for consumers |

The project itself builds on Kotlin 2.2.20 (root `build.gradle` plugin versions). The Kotlin DSL members are context-parameter members; from Kotlin 2.3 two members sharing a name are ambiguous, so the Java DSL has its own names (see "Java query DSL" below).

## Install matrix

Group `org.drivine`, version `11.0.0` for every artifact (`build.gradle`: `group = 'org.drivine'`, `version = '11.0.0'`).

| Artifact | Holds |
|---|---|
| `drivine4j` | the engines, managers, query DSL, schema management, `Transactions`, `Drivine`; depends on drivers, Jackson, HikariCP |
| `drivine4j-spring` | `DrivineTransactionManager` (a `PlatformTransactionManager`), `FalkorDbCleanupListener`; no Boot |
| `drivine4j-spring-boot-starter` | auto-configuration + `@EnableDrivine`, `@EnableDrivinePropertiesConfig`, `@EnableDrivineTestConfig`; depends on `drivine4j-spring`, Spring Boot |
| `drivine4j-coroutines` | `transactionSuspending { }` suspend transaction block (covered elsewhere) |
| `drivine4j-codegen` | KSP processor for Kotlin modules |
| `drivine4j-codegen-java` | Java annotation processor (APT) for Java modules |

`docs/03-installation.md` gives versioned coordinates only for `drivine4j-spring-boot-starter` and `drivine4j`, but **Maven Central confirms every module published at `11.0.0`** (repo1 metadata probed 2026-12-13: `drivine4j`, `drivine4j-spring`, `drivine4j-spring-boot-starter`, `drivine4j-coroutines`, `drivine4j-codegen`, `drivine4j-codegen-java`, `drivine4j-codegen-model`, `drivine4j-cli`). `drivine4j-codegen-model` ("the model file both processors write", `settings.gradle`) is a support module, not a dependency you add by hand.

## Spring setup

Annotations (package `org.drivine.autoconfigure`, all `@Target(CLASS)`, verified in starter src):

| Annotation | Enables |
|---|---|
| `@EnableDrivine` | Drivine's core bean configuration (`DrivineConfiguration`, schema configuration) from a `DataSourceMap` bean you provide; works without Boot |
| `@EnableDrivinePropertiesConfig` | builds the `DataSourceMap` from `database.datasources` properties; combine with `@EnableDrivine` |
| `@EnableDrivineTestConfig` | test wiring: container or local instance per datasource (see `testing-and-tools.md`) |

Auto-configuration class: `org.drivine.autoconfigure.DrivineAutoConfiguration`, registered via
`META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`. Turn it off with
`spring.autoconfigure.exclude=org.drivine.autoconfigure.DrivineAutoConfiguration`. It is `@Conditional` on a
datasource: an entry under `database.datasources` or a `DataSourceMap` bean; with neither, no Drivine beans appear.

Configuration property prefixes (all `@ConfigurationProperties`, verified in starter src):

| Prefix | Class | Keys |
|---|---|---|
| `database` | `DrivineProperties` | `datasources.<name>.{type, host, port, user-name, password, database-name}` — `type` is required per datasource |
| `drivine.schema` | `DrivineSchemaProperties` | `enabled` (startup run gate), `mode`, `recreate-on-drift`, and more (see `schema-and-search.md`) |
| `drivine.query` | `DrivineQueryProperties` | `index-advice` (`WARN` default, `FAIL`, `OFF`), `session-max-entries` |

Beans the starter/`@EnableDrivine` provide (all `@ConditionalOnMissingBean`, in `DrivineConfiguration`):
`SubtypeRegistry`, `DatabaseRegistry`, `TransactionContextHolder`, `DrivineTransactionManager` (as `PlatformTransactionManager`),
`Transactions`, `PersistenceManagerFactory`, `GraphObjectManagerFactory`. A `ConnectionProvider` bean registers alongside
property-built providers. Ask the factories for managers:

```kotlin
@Bean
fun neoManager(factory: PersistenceManagerFactory): PersistenceManager = factory.get("neo")
```

### Non-Spring setup (attested in `docs/04-quick-start.md`)

Make one `Drivine` and hand its managers around; `close()` ends every connection:

```kotlin
Drivine(DataSourceMap(mapOf("neo" to ConnectionProperties(/* type, host, port, userName, password, databaseName */))))
    .use { drivine ->
        val gom = drivine.graphObjectManager("neo")   // StatelessGraphObjectManager
        drivine.transaction { gom.save(person) }      // joins @Transactional propagations
    }
```

`drivine.persistenceManager(name)`, `drivine.persistenceManagerFactory`, `drivine.graphObjectManagerFactory` and
`drivine.transactions` are exposed too.

## Code generation modules

| Module | Kind | Entry point (verified) |
|---|---|---|
| `drivine4j-codegen` | KSP, for modules with Kotlin | `org.drivine.codegen.GraphViewProcessorProvider`, registered in `META-INF/services/com.google.devtools.ksp.processing.SymbolProcessorProvider` |
| `drivine4j-codegen-java` | APT, for Java modules | `org.drivine.codegen.java.GraphViewProcessor`, registered in `META-INF/services/javax.annotation.processing.Processor` |
| `drivine4j-codegen-model` | shared model-file writer | `org.drivine.codegen.model.ModelJson` / `ModelFiles` (no processor of its own) |

The KSP processor consumes `org.drivine.annotation.GraphView`, `org.drivine.annotation.NodeFragment` and
`org.drivine.annotation.RelationshipFragment` (`GraphViewProcessor.kt`, `getSymbolsWithAnnotation` calls).

Processor setup (attested in `docs/03-installation.md`):

```kotlin
// Gradle, Kotlin module
plugins {
    id("com.google.devtools.ksp") version "2.2.20-2.0.4"
    kotlin("jvm") version "2.2.0"
}
kotlin { compilerOptions { freeCompilerArgs.addAll("-Xcontext-parameters") } }
dependencies {
    implementation("org.drivine:drivine4j:11.0.0")
    ksp("org.drivine:drivine4j-codegen:11.0.0")
}
```

```groovy
// Gradle, Java module
dependencies {
    annotationProcessor 'org.drivine:drivine4j-codegen-java:11.0.0'
}
```

Maven KSP support uses the third-party `com.dyescape:kotlin-maven-symbol-processing` extension with
`org.drivine:drivine4j-codegen` attached to `kotlin-maven-plugin` (`docs/03-installation.md`).

### The model file

Both processors also write the module's model file `.drivine/model.json` beside its build file (and carry it in the jar as
`META-INF/drivine/model.json`). It lists fragments, relationship fragments and views with labels, stored property names,
subtypes, bags, indexes, and view relationship loads; drivine-cypher-spec defines the format. Keep it in source control.
Entries of code that left stay with `"removed": true`. Options (KSP `ksp { arg(…) }`, Java `-A…`):

| Option | Effect |
|---|---|
| `drivine.model` | `false` writes no model file |
| `drivine.model.module` | module name in the file (default: the module directory's name) |
| `drivine.model.file` | absolute output path; needed for KSP outside Gradle's layout (e.g. Maven) |

### What each processor generates

- KSP (`drivine4j-codegen`): the Kotlin `<View>QueryDsl` (with `Companion.INSTANCE`), generated `loadAll`/`deleteAll`/`count`
  extensions, and — for a `@GraphView` whose root fragment has a `@VectorIndex` — a generated `loadNearest` extension
  (`docs/0.0.54-codegen-loadnearest.md`; its signature gained `searchK` and `partitionLabel` in 0.0.79, both nullable).
  Kotlin codegen only for `loadNearest`: the Java APT path uses the fluent `JavaQueryBuilder`, not generated extensions.
- APT (`drivine4j-codegen-java`): the same query-DSL shapes for Java modules — a view held by another view's field, a
  `@RelationshipFragment`'s own Properties class (`dsl.staff.employer.title()`), self- and mutually-holding views
  (`dsl.reports.reports().person.name()`) — and the model file. It knows Gradle's and Maven's layouts and writes no model
  file when it compiles the tests.

## Java query DSL

Entry point: top-level `fun <T : Any> GraphObjectOperations.query(…)` in `org.drivine.query.dsl.JavaQueryBuilder.kt`, so
from Java it is `org.drivine.query.dsl.JavaQueryBuilderKt.query(graphObjectManager, ViewClass.class)`. `filterWith(XQueryDsl.class)`
picks the generated DSL (the builder reads its `Companion.INSTANCE` reflectively). Chain `where()`, `whereAny()`, `orderBy()`,
`seek()`, terminate with `loadAll()`, `loadFirst()`, `deleteAll()`.

```java
List<RaisedAndAssignedIssue> results = JavaQueryBuilderKt
    .query(graphObjectManager, RaisedAndAssignedIssue.class)
    .filterWith(RaisedAndAssignedIssueQueryDsl.class)
    .where(dsl -> dsl.getIssue().getState().isEqualTo("open"))
    .orderBy(dsl -> dsl.getIssue().getId().descending())
    .loadAll();
```

Operator names (renamed in 0.0.87 — verified on `PropertyReference`/`OrderExpression` in src):

| Operation | Java |
|---|---|
| Equality | `isEqualTo(v)` / `isNotEqualTo(v)` |
| Comparison | `isGreaterThan(v)`, `isAtLeast(v)`, `isLessThan(v)`, `isAtMost(v)` |
| Strings | `hasSubstring(s)`, `hasPrefix(s)`, `hasSuffix(s)` |
| Null | `isAbsent()` / `isPresent()` |
| Collections | `isIn(Arrays.asList(…))` |
| Type filter | `instanceOf(Subtype.class)` |
| AND / OR | chain `where(…)` / `whereAny(dsl -> Arrays.asList(…))` |
| Order | `ascending()` / `descending()`, then `nullsLast()` / `nullsFirst()` |
| Keyset cursor | `seek(dsl -> List.of(dsl.getProp().cursorAfter(v)))` |

Old Java names (`eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `isNull`, `isNotNull`, `contains`, `startsWith`, `endsWith`,
`asc`, `desc`, `after`) were renamed in 0.0.87; the Kotlin DSL is unchanged (`docs/0.0.87-java-dsl-names.md`).

Grouped reads are not on the query builder: they are `getGroups()` on either manager — the Kotlin property `groups: GroupOperations`
on `GraphObjectOperations` — e.g. Java `manager.getGroups().countBy(T.class, "page")`, and `GroupOperations` methods
(`countBy`, sums/averages, `rowsOf`, …) per the Kotlin→Java table in `docs/13-java-query-dsl.md`. A Java field has no
nullability, so `key` of one reports at read time; `keyOrNull` reads null.

## Java interoperability (rules from `docs/14-java-interoperability.md`)

- `@NodeFragment`, `@RelationshipFragment`, `@GraphView` runtime, `instanceOf()`, generic collections, polymorphism: full
  Java support. DSL generation: KSP for modules with Kotlin, `drivine4j-codegen-java` for Java modules.
- Recommended pattern: define `@GraphView` classes in Kotlin (their DSL comes from KSP), everything else may be Java.
- A fragment may extend a Java base class with private fields, `@NodeId private String id;` among them: the base's fields
  are its state, saved and loaded, and its schema annotations (`@Unique` etc.) are declared. A redeclared subclass field
  hides the base's. A Kotlin base class's private properties are NOT stored (Kotlin reflection leaves them out).
- Polymorphic types work with sealed classes or `@JsonSubTypes`.

## Sample-app idiom

`drivine4j-sample` is a workspace module ("Sample application demonstrating usage", `settings.gradle`). The attested
domain idiom is fragments + views in Kotlin (`docs/04-quick-start.md`):

```kotlin
@NodeFragment(labels = ["Person"])
data class Person(@NodeId val id: String, val name: String)

@GraphView
data class PersonContext(@Root val person: Person)   // Java fragments referenced from a Kotlin view
```