# Testing Patterns

How the module's own test suite exercises its API — reuse these shapes for tests of your
spec-driven agent. All of it is JVM unit-test territory: no Spring context, no LLM.

## Parsing YAML step files

Plain Jackson + Kotlin module is enough — the polymorphic `stepType` resolution rides along from
the annotations on `StepSpec`:

```kotlin
private val yamlMapper = ObjectMapper(YAMLFactory()).registerKotlinModule()

val spec = yamlMapper.readValue(yaml, StepSpec::class.java)
assertInstanceOf(PromptedActionSpec::class.java, spec)
val action = spec as PromptedActionSpec
assertEquals(setOf("UserInput"), action.inputTypeNames)
assertEquals("Summary", action.outputTypeName)
assertEquals("action", action.stepType)
assertFalse(action.nullable)          // defaults
assertTrue(action.pre.isEmpty())
assertTrue(action.post.isEmpty())
```

For goals: same with `GoalSpec`, asserting `stepType == "goal"` and `outputTypeName`.

## Repository round-trips

Temp directory + real filesystem (the repository is thin; don't mock it):

```kotlin
val tempDir = Files.createTempDirectory("step-spec-test").toFile()
val repository = YmlStepSpecRepository(tempDir.absolutePath)

repository.save(actionSpec)
assertTrue(File(tempDir, "testAction.yml").exists())   // file named <name>.yml
// saved content contains stepType: "goal" style markers — assert on content for goals
// save creates nested dirs, overwrites same-name files, and findAll() returns what save wrote
```

Also worth pinning: a malformed file in the directory does **not** fail `findAll()` — it's skipped
with a warning. Test that your suite of step files loads *completely*:

```kotlin
val specs = YmlStepSpecRepository("src/test/resources/steps").findAll().toList()
assertEquals(expectedStepCount, specs.size)   // catches silently-skipped broken files
```

## Scope building

Mock the platform and repository; assert the emitted scope:

```kotlin
val agentPlatform = mockk<AgentPlatform>(relaxed = true)
val dataDictionary = mockk<DataDictionary>()
every { dataDictionary.domainTypes } returns emptyList()
val repository = mockk<StepSpecRepository>()
every { repository.findAll() } returns listOf(
    PromptedActionSpec(name = "summarize", description = "Summarize text",
        inputTypeNames = setOf("UserInput"), outputTypeName = "Summary",
        prompt = "Summarize: {{userInput}}"),
    GoalSpec(name = "generateReport", description = "Generate a report", outputTypeName = "Report"),
)

val scope = StepSpecAgentScopeBuilder(
    name = "test-scope", agentPlatform = agentPlatform,
    repository = repository, dataDictionary = dataDictionary,
).createAgentScope()

assertEquals(1, scope.actions.size)
assertEquals(1, scope.goals.size)
```

`deploy()` additionally calls `agentPlatform.deploy(scope)` — verify with
`verify { agentPlatform.deploy(any()) }` on the relaxed mock.

## Variable naming

Directly testable (internal, same-module or via reflection):
`PromptedActionSpec.variableNameFor("com.example.UserInput") == "userInput"`. In your own code,
assert prompt templates against `variableNameFor` rather than hand-derived names.

## Template-model flattening for DomainInstance inputs

The module pins that a `DomainInstance` input is presented to Jinja as its **properties map** (a
minimal `FakeCarrier(override val domainType, override val properties) : DomainInstance` suffices):
build the action with an input type whose blackboard value is such a carrier, call the internal
`templateModel(processContext)`, and assert `model["hubSpotContactCreated"]` is the payload map so
`{{ hubSpotContactCreated.email }}` resolves. If you fork or wrap the action, keep this behavior —
dotted accessors on signal types depend on it.

## Compiler tests (mock the Ai chain, never a real LLM)

The compiler chain is `ai.withLlm(...) → PromptRunner → .withId(...) → .rendering("compiler/…") →
.createObject(Compiled*::class.java, model)` — mockk each hop and return a canned `Compiled*`
object (they're `internal`; tests inside the module can construct them directly):

```kotlin
val ai = mockk<Ai>(); val promptRunner = mockk<PromptRunner>(); val rendering = mockk<PromptRunner.Rendering>()
every { ai.withLlm(any<LlmOptions>()) } returns promptRunner
every { promptRunner.withId(any()) } returns promptRunner
every { promptRunner.rendering("compiler/compile_action") } returns rendering
every { rendering.createObject(CompiledAction::class.java, any()) } returns compiledAction

val result = DefaultNaturalLanguageCompiler(ai).compileAction(spec, context)
assertTrue(result.success)
```

Variants the module demonstrates:

- **Failure**: make `createObject` throw → assert `!result.success`, one error whose message
  contains the exception text and `source == spec.name`.
- **Template model**: `verify { rendering.createObject(…, match { it.containsKey("bindings") … }) }`.
- **compileAgent post-processing**: canned `CompiledAgent`s exercise short-name→FQN resolution,
  clash errors, stub inference (assert the inferred type has empty properties), goal naming
  `"<name>-goal"`, and "no intermediate types when existing types suffice".
- Contexts are `StepSpecContext(name, dataDictionary = mockk with domainTypes, toolGroups =
  listOf(ToolGroupDescription("Search the web", "web")), tools = emptyList())`.

## End-to-end

For whole-agent runs use the framework's test support (`FakeOperationContext`,
`FakePromptRunner`, `EmbelMockitoIntegrationTest` — see the **embabel-agent** skill); from this
module's side the contract is just: deploy the scope, run the agent, assert the blackboard holds an
entry under each action's derived output variable name.
