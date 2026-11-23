---
name: embabel-agent-spec
version: 1.0.0
description: >-
  Declarative YAML agent steps and natural-language-to-agent compilation for the experimental
  embabel-agent-spec module of the Embabel agent framework. Covers defining Embabel actions and
  goals as YAML step specs (StepSpec, PromptedActionSpec, GoalSpec), deploying a steps directory
  as an AgentScope (StepSpecAgentScopeBuilder, YmlStepSpecRepository, StepSpecRepository), and
  compiling a natural-language description into a working agent (NaturalLanguageCompiler,
  DefaultNaturalLanguageCompiler, compileAgent, compileAction, compileGoal, intermediate
  DynamicTypes). Triggers on mentions of embabel-agent-spec, YAML-based Embabel agents, a steps/
  directory of agent steps, declarative Embabel actions without Kotlin or Java code, or compiling
  an agent from a description; applies to any spec-driven or YAML-driven Embabel step task, even
  when the request just asks to define an agent in YAML. Not for annotation-based Embabel agents
  (@Agent/@Action — embabel-agent skill) or Embabel realms (embabel-worlds-realm-spec skill).
metadata:
  author: "Iván Rodríguez Murillo <wantez@gmail.com>"
  version: 1.0.0
  tags: [embabel, agents, jvm, kotlin, yaml, declarative]
---

# Embabel Agent Spec (experimental)

`embabel-agent-spec` is the experimental module of
[`embabel/embabel-agent-experimental`](https://github.com/embabel/embabel-agent-experimental/tree/main/embabel-agent-spec)
that lets an Embabel agent's **steps be declared rather than coded**: actions and goals live in YAML
files (or any `StepSpecRepository`), are emitted at runtime into executable `Action`/`Goal` objects,
and plug into the normal GOAP planning loop. Its second half is a **natural-language compiler**: an
LLM turns a plain-English description into those same step specs — including multi-action chains with
new intermediate `DynamicType`s.

## Purpose

The grounded guide for spec-driven Embabel steps: correct YAML step files, correct scope deployment,
correct use of the natural-language compiler, and honest knowledge of what this experimental module
does *not* do.

## When to use

- Authoring Embabel actions/goals as YAML instead of `@Action`/`@AchievesGoal` Kotlin/Java
- Loading a `steps/` directory of YAML steps and deploying it as an `AgentScope`
- Compiling a natural-language description into an agent (`compileAgent`) or single action/goal
- Extending `StepSpec` with custom step types (polymorphic `stepType` values)
- Debugging why a YAML-declared action never runs or renders an empty prompt

## When NOT to use

- Annotation-based Embabel agents — the **embabel-agent** skill (v1.5.x API) is the right map
- Embabel realms (`realm.yml`, worlds, virtual joins) — the **embabel-worlds-realm-spec** skill
- Chatbot conversation stores — **embabel-chatbot**; tracing — **embabel-otel**

## Prerequisites

- **JDK 17+** (module CI builds on 21), **Maven**; Kotlin-friendly API (Java works, builder is Kotlin-idiomatic)
- A working **Embabel agent platform** (`embabel-agent-api`, Spring Boot app) — this module is an add-on, not a standalone framework
- The module is **experimental**: one published release (`0.3.2` on Maven Central, tied to the old agent 0.3.x line); `main` tracks the agent 1.5.x line as `1.5.5-SNAPSHOT` and deploys snapshots from CI. See `references/installation.md` before writing dependency coordinates.

## Instructions

1. Pick the job: **author YAML steps** (§YAML step format), **deploy them** (§Scope deployment), or **compile from prose** (§Natural-language compiler). Each points to a reference file — read it before writing code.
2. Remember the bridge rule: every step becomes an ordinary planner-visible action/goal. Types are the contract — input/output **type names** (not method signatures) drive the data flow, and variable names are derived from type names (§Variable naming).
3. Never assert an API symbol not named here or in `references/` — this module is small and fully enumerated; anything else is from the core framework (check the embabel-agent skill) or does not exist.
4. Cross-check §Pitfalls before finalizing; run the §Verification checklist for any deliverable.

## Core concepts

- **StepSpec** — interface for a declarable step; `stepType` is the Jackson polymorphic discriminator (`action`, `goal`, or a fully-qualified class name), and `emit(StepSpecContext)` produces the executable `Action` or `Goal`.
- **PromptedActionSpec** — the `action` subtype: an LLM-prompted transformation from input type names to one output type name, with optional `pre`/`post` SpEL conditions, `llm` options, tool groups/tools/references, `cost`/`value`, `canRerun`, `nullable`, `export`.
- **GoalSpec** — the `goal` subtype: `name`, `description`, `outputTypeName`, optional `export`.
- **StepSpecContext** — the environment an emit sees: `DataDictionary` (domain types), available tool groups, tools, LLM references.
- **StepSpecRepository** — SPI (`save`/`findAll`); the built-in `YmlStepSpecRepository` reads a directory of one-file-per-step YAML.
- **StepSpecAgentScopeBuilder** — loads all specs, emits them, and assembles/deploys an `AgentScope` (actions + goals; conditions are always empty).
- **NaturalLanguageCompiler** — LLM-driven translation of descriptions into `PromptedActionSpec`/`GoalSpec`; `compileAgent` decomposes a task into chained actions plus intermediate `DynamicType`s and a generated goal.

> **Key insight:** this module moves the *declaration* of steps out of code, but not the *semantics* — the planner still chains steps purely by type: action N's `outputTypeName` must match action N+1's `inputTypeNames`.

## Examples

A minimal two-step chain, wired only by types — `steps/cleanText.yml` feeds
`steps/summarize.yml`, whose output satisfies the goal:

```yaml
# steps/cleanText.yml
stepType: action
name: cleanText
description: Strip boilerplate from raw user input
inputTypeNames:
  - UserInput
outputTypeName: CleanedText
prompt: "Remove boilerplate and return the core text: {{userInput.content}}"
```

```yaml
# steps/summarize.yml
stepType: action
name: summarize
description: Summarize the cleaned text
inputTypeNames:
  - CleanedText
outputTypeName: Summary
prompt: "Summarize the following: {{cleanedText}}"
```

```yaml
# steps/done.yml
stepType: goal
name: summarized
description: A summary of the user's input exists
outputTypeName: Summary
```

```kotlin
StepSpecAgentScopeBuilder(
    name = "summarizer",
    agentPlatform = platform,
    repository = YmlStepSpecRepository("./steps"),
).deploy()
```

Compile the same shape from prose instead of hand-writing it:

```kotlin
val result = DefaultNaturalLanguageCompiler(ai)
    .compileAgent("summarizer", "Clean raw user input, then summarize it", context)
check(result.success) { result.errors.joinToString { it.message } }
YmlStepSpecRepository("./steps").saveAll(result.actions + listOfNotNull(result.goal))
```

More (SpEL-gated notifications, multi-input actions, custom `stepType` classes):
`references/yaml-format.md` and `references/nl-compiler.md`.

## YAML step format

One YAML file per step, named `<name>.yml` (that's what `save` writes and `findAll` scans).

Action (`stepType: action`):

```yaml
stepType: action
name: summarize
description: Summarize the input text
inputTypeNames:
  - UserInput
outputTypeName: Summary
prompt: "Summarize the following: {{userInput.content}}"
```

Goal (`stepType: goal`):

```yaml
stepType: goal
name: completed
description: Processing is complete
outputTypeName: Summary
```

Optional action fields: `llm` (e.g. `temperature`, `model`), `pre`/`post` (SpEL strings), `cost`,
`value`, `canRerun`, `nullable`, `export`, `toolGroups`, `tools`, `references`. Full field-by-field
semantics, goal `export`, and custom `stepType` subtypes: `references/yaml-format.md`.

## Variable naming (the rule that bites)

Prompt template variables are **derived from type names**, never chosen: decapitalize the simple
name after stripping any package. `UserInput` → `userInput`, `com.example.ReferenceDocument` →
`referenceDocument`. The prompt in an action must reference exactly those names; declared inputs
missing from the blackboard at execution throw `IllegalArgumentException`. `userInput` is always
available as the last `UserInput` on the blackboard. Details and the `DomainInstance` property-map
flattening (why `{{ hubSpotContactCreated.email }}` works): `references/runtime-execution.md`.

## Scope deployment

```kotlin
val scope = StepSpecAgentScopeBuilder(
    name = "my-agent",
    agentPlatform = platform,
    repository = YmlStepSpecRepository("/path/to/steps"), // default: ${user.dir}/steps
).deploy()
```

The builder defaults the repository to `<working dir>/steps` and the data dictionary to the
platform itself. Custom repositories (DB, classpath) just implement `StepSpecRepository`; custom
step classes register via `@JsonTypeName`/`registerSubtypes` or are referenced by FQN as
`stepType`. See `references/scope-deployment.md`.

## Natural-language compiler

```kotlin
val compiler = DefaultNaturalLanguageCompiler(context.ai()) // temperature 0.1 by default
val result = compiler.compileAgent("research-agent", "Research a topic and write a report", context)
// result.actions: List<PromptedActionSpec>, result.goal: GoalSpec ("<name>-goal"),
// result.intermediateTypes: List<DynamicType>
```

- `compileAction` / `compileGoal` handle single steps; `compileAgent` decomposes a whole task into
  chained actions, defining new intermediate types only when needed; `compile` delegates to
  `compileAgent`; `compileAll` batch-compiles explicit action/goal lists.
- Filter language ("when X", "only if Y") is extracted into SpEL `pre` conditions, **not** into
  Jinja `if` blocks in the prompt — keep descriptions filter-free or expect the compiler to gate the action.
- The compiler resolves short type names to platform FQNs, **fails** on intermediate types that
  clash with existing domain types, and silently auto-infers empty stub types for references the
  LLM forgot to define (watch for "Auto-inferring stub intermediate type" warnings).
- Compiled actions run with **default** LLM options; compile-time temperature only affects compilation.

Prompts used, extraction rules, result/error types: `references/nl-compiler.md`.

## Execution model (what a YAML action actually does)

At execution the rendered Jinja prompt goes to the LLM and the output is placed on the blackboard
under the derived variable name. Output resolution by `outputTypeName`:

| `outputTypeName` | Call | Blackboard value |
|---|---|---|
| JVM/domain class on classpath | `createObject` into that type | typed object |
| `DynamicType` (schema-only) | JSON-schema-constrained `generateText` | `Map` (not typed) |
| `void` | plain `generateText` | raw `String` |

For "notify the user" semantics, output `com.embabel.agent.spec.model.BackgroundMessage` — the
compiler prompt steers toward it, and platform actions consuming message types deliver them.
`export: true` auto-generates a goal so the chat LLM can invoke the action directly (the YAML
analogue of `@AchievesGoal`). Full detail: `references/runtime-execution.md`.

## Pitfalls

- **Silent skips**: `YmlStepSpecRepository.findAll` skips unparseable files with only a `WARN` log —
  a typo'd step quietly disappears. Unknown YAML properties are also ignored (`FAIL_ON_UNKNOWN_PROPERTIES`
  disabled), so misspelled field names do nothing. Grep logs for `Failed to read` after deploying.
- **Filename ≠ step name**: files are free-named for reading, but `save` writes `<name>.yml`; two
  steps named the same overwrite each other via `save`.
- **Default repo path is `${user.dir}/steps`** — surprising under test forks/containerized runs; pass the directory explicitly.
- **No conditions**: the builder deploys `conditions = emptySet()`; `@Condition`-style predicates have no YAML counterpart here — encode gating in `pre`.
- **DynamicType outputs are `Map`s** — downstream JVM actions expecting a typed object won't bind; nested object properties are unsupported in the generated JSON schema (flat string/number/boolean/integer properties only).
- **`pre` SpEL forms**: both `#order.total > 0` (framework form) and the compiler's `spel:order.total > 0` prefix appear in the module; the prefix is what the compiler emits — don't hand-write it in YAML unless you mirror the compiler output.
- **Compiler goal name is fixed**: `"<agentName>-goal"`, output type = last action's output.
- **Experimental API**: `main` ≠ published; verify the version line before quoting coordinates (`references/installation.md`).

## Limitations

Known constraints of the module itself (not usage mistakes) — see `references/installation.md`
and `references/runtime-execution.md`:

- **Experimental**: no published artifact on the current agent 1.5.x line (only `0.3.2` on Maven
  Central, tied to the old 0.3.x agent); API shapes can still change between snapshot builds.
- **No YAML form of `@Condition`** — the builder deploys `conditions = emptySet()`; gate actions
  with `pre` SpEL instead.
- **One output per action**; `DynamicType` outputs arrive as untyped `Map`s; the generated JSON
  schema supports flat string/number/boolean/integer properties only (nested object properties throw).
- **No property-level input inference** — `referencedInputProperties` is empty, so property
  requirements are never derived from `{{var.prop}}` usage in prompts.
- **`references:` resolves to nothing** unless a custom builder path populates
  `StepSpecContext.availableReferences`; unresolved `tools`/`references` names are dropped silently.
- **Compiler specifics**: the generated goal is always named `"<agentName>-goal"`;
  intermediate `DynamicType`s are not persisted by the step repository; compiled actions run with
  default runtime `LlmOptions`.

## Troubleshooting

| Error / symptom | Cause | Solution |
|---|---|---|
| Deployed scope has fewer actions than step files; `Failed to read <file>` WARN in logs | Malformed YAML file skipped by `findAll` (never fatal) | Parse each file (`ObjectMapper.readValue(…, StepSpec::class.java)`) in a test; fix the file the WARN names |
| Scope has 0 actions and no warnings | Repository directory wrong — default is `${user.dir}/steps` and a missing dir reads as empty | Pass the directory explicitly to `YmlStepSpecRepository` |
| `Unknown type id '<x>'. Known names: [action, goal]` | `stepType` is neither a registered short name nor an FQN | Use `action`/`goal`, register the subtype (`additionalSubtypes`/`@JsonTypeName`), or use the class FQN |
| `Type id '<x>' looks like a class name but was not found on the classpath` | FQN `stepType` class not on the runtime classpath | Add the providing dependency or fix the name |
| `Input variable '<n>' not found in process context.` | Prompt references a variable that is not a declared input's derived name (or the type never lands on the blackboard) | Use the decapitalized simple type name; check that a producer action outputs that type |
| `{{var.prop}}` renders blank | Variable name mismatch, or a `DomainInstance` carrier not flattened to its `properties` | Verify naming; on forks/wrappers of the action keep the properties-map flattening (`references/runtime-execution.md`) |
| `Output type '<t>' not found in agent schema types.` | `outputTypeName` is neither a known domain type nor a loadable class | Declare the `DynamicType` on the agent, fix the name, or use `void` |
| Dynamic-type action fails parsing its answer | LLM returned non-JSON or schema had nested object properties | Keep dynamic schemas flat; prefer a JVM output type when one exists |
| `Auto-inferring stub intermediate type '<X>'` WARN from the compiler | Compiled description referenced a type the LLM never defined | Sharpen the description; stubs have no properties, so field accessors render blank |
| Action never callable from the chat LLM | `export: false` | Set `export: true` (auto-generates the invocation goal) |

## Verification checklist

- [ ] Each step file parses (`stepType` recognized; name/description present) — no `Failed to read` warnings
- [ ] Every `{{var}}` in a prompt equals the decapitalized simple name of a declared input type (or `userInput`)
- [ ] Action chains type-connect: each action's `outputTypeName` appears in a successor's `inputTypeNames` or a goal's
- [ ] Output types resolvable: JVM class on classpath, declared `DynamicType`, or `void`
- [ ] Filter conditions from the description live in `pre`, not in Jinja `if` blocks
- [ ] Scope deployed via `deploy()` and actions visible in the planner (platform logs show N actions / M goals)
- [ ] For compiler output: no type-clash errors; stub-inference warnings addressed

## Reference files

| File | Read when |
|------|-----------|
| `references/installation.md` | Choosing dependency coordinates / version line |
| `references/yaml-format.md` | Writing or reviewing a step file; custom step types |
| `references/runtime-execution.md` | Prompt rendering, output resolution, `export`, `BackgroundMessage` |
| `references/scope-deployment.md` | Builder/repository wiring, custom repositories & subtypes |
| `references/nl-compiler.md` | Using or extending the compiler, its prompts, result semantics |
| `references/testing.md` | Writing tests against the module's API |
