# Natural-Language Compiler

`com.embabel.agent.spec.compile` — turns prose into executable step specs.

## API

```kotlin
interface NaturalLanguageCompiler {
    fun compileAction(spec: NaturalLanguageActionSpec, context: StepSpecContext): CompilationResult<PromptedActionSpec>
    fun compileGoal(spec: NaturalLanguageGoalSpec, context: StepSpecContext): CompilationResult<GoalSpec>
    fun compileAgent(name: String, description: String, context: StepSpecContext): AgentCompilationResult
    fun compile(name: String, description: String, context: StepSpecContext): AgentCompilationResult  // = compileAgent
    fun compileAll(actions: List<NaturalLanguageActionSpec>, goals: List<NaturalLanguageGoalSpec>,
                   context: StepSpecContext): CompilationResults
}
```

Inputs are just `(name, description)` pairs — `NaturalLanguageActionSpec` /
`NaturalLanguageGoalSpec`. Everything else (types, prompt, tools, preconditions) is inferred by an
LLM from the `StepSpecContext`'s data dictionary and tool groups.

```kotlin
class DefaultNaturalLanguageCompiler(
    ai: Ai,                                        // any Ai (context.ai() in an action, or platform-provided)
    llmOptions: LlmOptions = LlmOptions(temperature = 0.1),  // compile-time only
) : NaturalLanguageCompiler
```

Each call runs `ai.withLlm(llmOptions).withId("compile-<kind>:<name>").rendering("compiler/compile_<kind>").createObject(<Compiled…>::class.java, model)` — the three bundled Jinja templates are
`compiler/compile_action`, `compiler/compile_goal`, `compiler/compile_agent` (in
`src/main/resources/prompts/compiler/` of the module jar).

## Result types

- `CompilationResult<S>` — `result: S?`, `errors: List<CompilationError>`;
  `success = result != null && errors.isEmpty()`. Helpers: `CompilationResult.success(spec)`,
  `.failure(message, source, cause)`.
- `CompilationResults` — aggregate over `compileAll`; `success` requires **all** results successful.
- `AgentCompilationResult` — `actions: List<PromptedActionSpec>`, `goal: GoalSpec?`,
  `intermediateTypes: List<DynamicType>`, `errors`; `success = errors.isEmpty() && actions.isNotEmpty()`.
- `CompilationError(message, source, cause)` — `source` is the spec/agent name.

Failures are **returned, never thrown**: an LLM exception becomes
`CompilationError("Failed to compile <kind>: <message>", source, cause)`.

## compileAgent pipeline (what the implementation actually does)

1. LLM returns a `CompiledAgent`: `intermediateTypes` (name/description/properties with
   string|number|boolean|integer types), ordered `actions` (inputs, output, pre/post, prompt,
   toolGroups, nullable), and a `goalDescription`.
2. **Short-name resolution**: every referenced type name that isn't an exact data-dictionary name
   is mapped simple-name → FQN when unique (`Resolved short type name '<simple>' to '<fqn>'`).
3. **Clash validation**: an intermediate type whose name equals an existing domain type is a hard
   error (`Intermediate type '<X>' clashes with existing domain type`) — compilation fails, nothing
   is returned.
4. **Stub inference**: any referenced type still unknown becomes an empty
   `CompiledTypeDefinition(name, "Auto-inferred type")` with a WARN
   (`Auto-inferring stub intermediate type '<X>'`). Treat these warnings as a quality signal: the
   description was unclear or the LLM hallucinated a type; a stub has **no properties**, so prompts
   referencing its fields render blank.
5. Intermediate types become `DynamicType`s with `ValuePropertyDefinition`s; actions become
   `PromptedActionSpec`s with **default** runtime `LlmOptions`.
6. A `GoalSpec` is generated: `name = "<agentName>-goal"`, `description = goalDescription`,
   `outputTypeName = <last action's output>`.

## What the prompts instruct the LLM (and what you should write in descriptions)

From the three bundled templates:

- **Type reuse over invention**: prefer existing domain types as outputs; new intermediate types
  only when chaining genuinely needs them, PascalCase, never duplicating an existing type.
- **Auto-chaining on existing types**: outputting a type that existing platform actions consume
  (e.g. a message/notification type) triggers that platform behavior — the compiler exploits this
  to connect YAML agents to platform capabilities.
- **`void` last**: only when side effects happen entirely via tool calls and no type captures the
  result.
- **Precondition extraction** (stressed in `compile_action`, "DO THIS FIRST"): phrases like "when
  X", "if Y", "only when Z" must become SpEL `pre` entries —
  `spel:email.sender.contains('Richard Beck')`, `spel:order.total > 100`,
  `spel:gitHubIssueEvent.ghIssue.state.name() == 'OPEN'` — and the prompt must **not** then
  duplicate the condition as a Jinja `{% if %}`. Conditions requiring AI judgment stay out of `pre`.
- **Notification actions**: output `com.embabel.agent.spec.model.BackgroundMessage` and generate
  the message content in the prompt (see `runtime-execution.md`).
- **Variable naming** is restated to the LLM: decapitalized type names; prompts reference inputs as
  `{{varname}}`.
- Tool groups are offered as `role: description` pairs from the context; the action's
  `toolGroups` picks roles.

Practical consequence: descriptions that name their filter conditions and expected artifact types
compile into better specs than vague ones — the compiler is doing type selection, not mind reading.

## Single-step compilation notes

- `compileAction` produces a `PromptedActionSpec` with `llm = LlmOptions()` (defaults) regardless
  of the compile-time temperature; set runtime LLM options by editing the saved YAML afterwards.
- `compileGoal` only chooses the goal's `outputTypeName` from the dictionary.
- The compiled `name` is forced to the requested spec name by the prompt
  ("The action name should be `{{actionSpecification.name}}`").

## Extending

- Replace `DefaultNaturalLanguageCompiler` by implementing `NaturalLanguageCompiler` — `compile`
  and `compileAll` have defaults delegating to the three core methods.
- The compiler's `Compiled*` data classes are `internal`; customization happens through the
  `StepSpecContext` (richer dictionaries/tool groups give better compilations), not by subclassing
  prompt structures.
