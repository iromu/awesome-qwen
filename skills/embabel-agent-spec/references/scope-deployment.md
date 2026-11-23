# Scope Deployment & Repositories

How YAML steps become a live `AgentScope` on the platform.

## StepSpecAgentScopeBuilder

```kotlin
class StepSpecAgentScopeBuilder(
    name: String = "yml-steps",
    agentPlatform: AgentPlatform,
    repository: StepSpecRepository = YmlStepSpecRepository(System.getProperty("user.dir") + "/steps"),
    dataDictionary: DataDictionary = agentPlatform,          // platform's own domain types
    toolGroups: List<ToolGroupDescription> = agentPlatform.toolGroupResolver.availableToolGroups(),
    tools: List<Tool> = emptyList(),
) : AgentScopeBuilder
```

- `createAgentScope()` — reads every spec from the repository, calls `emit(StepSpecContext)` on
  each, sorts emissions into actions/goals, and returns
  `AgentScope(name, description = "Agent scope built from YAML step definitions", actions, goals,
  conditions = emptySet())`.
- `deploy()` — `createAgentScope()` + `agentPlatform.deploy(scope)`; returns the scope. Logs
  `Deployed AgentScope '<name>' to platform`.

The `StepSpecContext` handed to every `emit` carries: builder `name`, the `dataDictionary`, the
`toolGroups` list, and the builder's `tools` (note: `availableReferences` defaults to empty —
`references:` in YAML resolves against nothing unless a custom builder path populates it).

Log lines to look for: `Building AgentScope from N step definitions` and
`Built AgentScope with X actions and Y goals` — the cheapest check that your files actually loaded.

Spring wiring example:

```kotlin
@Configuration
class StepSpecConfig {
    @Bean
    fun yamlSteps(platform: AgentPlatform): AgentScope =
        StepSpecAgentScopeBuilder(
            name = "yaml-steps",
            agentPlatform = platform,
            repository = YmlStepSpecRepository("./steps"),
        ).deploy()
}
```

Conditions: the builder always deploys `conditions = emptySet()`. There is no YAML form of
`@Condition`; gate actions with `pre` SpEL instead.

## StepSpecRepository (SPI)

```kotlin
interface StepSpecRepository {
    fun save(entity: StepSpec<*>): StepSpec<*>
    fun saveAll(entities: Iterable<StepSpec<*>>): Iterable<StepSpec<*>>  // = entities.map { save(it) }
    fun findAll(): Iterable<StepSpec<*>>
}
```

Any source works — classpath resources, a database, the natural-language compiler's output. The
builder only calls `findAll()`.

```kotlin
class InMemoryStepSpecRepository(specs: List<StepSpec<*>>) : StepSpecRepository {
    private val items = specs.toMutableList()
    override fun save(entity: StepSpec<*>): StepSpec<*> { items.add(entity); return entity }
    override fun findAll(): Iterable<StepSpec<*>> = items
}
```

## YmlStepSpecRepository

```kotlin
YmlStepSpecRepository(
    dir: String,
    additionalSubtypes: List<Class<out StepSpec<*>>> = emptyList(),
)
```

- **`findAll()`**: lists `*.yml` files in `dir`; a missing directory returns an empty list (no
  error — a wrong path looks like "no steps"). Each file is parsed as a `StepSpec`; a file that
  fails to parse is **skipped with a WARN** (`Failed to read <file>: <message>`) — steps vanish
  silently from the scope, so check logs after deploys.
- **`save()`**: writes `<dir>/<name>.yml`, creating the directory tree as needed; same-name saves
  overwrite. Output is indented YAML with a `stepType:` property (round-trips with `findAll`).
- Mapper config: Kotlin module registered; `FAIL_ON_UNKNOWN_PROPERTIES` disabled (typos in field
  names are ignored); `USE_NATIVE_TYPE_ID` disabled; `additionalSubtypes` registered for
  `@JsonTypeName`-style short names (FQN stepTypes work without registration — see
  `yaml-format.md`).

## Interaction with annotation-defined agents

A deployed `AgentScope` sits alongside scopes from annotated code; the planner sees all actions and
goals reachable by the agent. YAML actions chain with `@Action` methods purely by type: a YAML
action outputting `com.example.Summary` feeds an annotated action that takes `Summary` (and vice
versa). Where the domain types come from matters though — the builder's data dictionary defaults to
the **platform**, so platform-known domain types (from deployed annotated agents) are resolvable at
emit time; types known only to a specific agent may resolve later via the
`Class.forName` fallback at execution (see `runtime-execution.md`).

## Deploying compiler output

The natural-language compiler produces the same `PromptedActionSpec`/`GoalSpec` objects, so the
standard pattern is:

```kotlin
val result = DefaultNaturalLanguageCompiler(ai).compileAgent("my-agent", description, context)
check(result.success) { result.errors.joinToString { it.message } }

val repo = YmlStepSpecRepository("./steps")            // persist for inspection/version control
repo.saveAll(result.actions + listOfNotNull(result.goal))
// result.intermediateTypes are DynamicTypes the consuming agent must declare —
// they are not persisted by the step repository.
StepSpecAgentScopeBuilder(name = "my-agent", agentPlatform = platform, repository = repo).deploy()
```

Keep the generated YAML under version control between recompiles: it's the diffable artifact that
shows what a recompilation changed.
