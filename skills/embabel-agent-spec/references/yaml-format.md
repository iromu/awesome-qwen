# YAML Step Format

One YAML file per step. The `stepType` property selects the spec class; built-in values are
`action` and `goal`. File names are irrelevant when reading (all `*.yml` files in the repository
directory are scanned); `YmlStepSpecRepository.save` writes `<name>.yml`.

## Action spec (`stepType: action` → `PromptedActionSpec`)

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `stepType` | string | `action` | Discriminator |
| `name` | string | — | Unique action name; also the file name on `save` |
| `description` | string | — | What the action does — the planner reads this |
| `inputTypeNames` | set of strings | — | Fully qualified or simple type names; each becomes an `IoBinding` with variable name = decapitalized simple name |
| `outputTypeName` | string | — | Exactly one output; JVM class name, declared `DynamicType` name, or `void` |
| `prompt` | string | — | Jinja template; `{{var}}` = derived variable names |
| `llm` | `LlmOptions` object | defaults | e.g. `temperature: 0.7`, `model: gpt-4` |
| `pre` | list of strings | `[]` | SpEL preconditions gating execution |
| `post` | list of strings | `[]` | SpEL postconditions |
| `cost` | 0..1 | `0.0` | For utility planning |
| `value` | 0..1 | `0.0` | For utility planning |
| `canRerun` | boolean | `false` | Rerunnable within one agent process |
| `toolGroups` | list of strings | `[]` | Tool group **roles** (e.g. `web`, `math`) |
| `tools` | list of strings | `[]` | Named tools resolved against `StepSpecContext.tools`; **unresolved names are silently dropped** |
| `references` | list of strings | `[]` | Named LLM references resolved against `StepSpecContext.availableReferences`; unresolved silently dropped |
| `nullable` | boolean | `false` | Output may be null → drives replanning |
| `export` | boolean | `false` | Auto-generates a goal so the chat LLM can call this action directly (YAML analogue of `@AchievesGoal`) |

Unknown properties are **ignored** (`FAIL_ON_UNKNOWN_PROPERTIES` is disabled), so a misspelled
field neither fails nor does anything — verify by parsing, not by eye.

### Minimal action

```yaml
stepType: action
name: summarize
description: Summarize the input text
inputTypeNames:
  - UserInput
outputTypeName: Summary
prompt: "Summarize the following: {{userInput.content}}"
```

### Action with LLM options and tool groups

```yaml
stepType: action
name: analyze
description: Analyze the input data with specific LLM settings
llm:
  temperature: 0.7
  model: gpt-4
inputTypeNames:
  - RawData
outputTypeName: Analysis
prompt: "Analyze this data: {{rawData}}"
toolGroups:
  - search
  - web
nullable: true
```

### Action with conditions (SpEL)

```yaml
stepType: action
name: validateOrder
description: Validate an order before processing
inputTypeNames:
  - Order
outputTypeName: ValidatedOrder
pre:
  - "#order.total > 0"
  - "#order.items.size() > 0"
post:
  - "#validatedOrder.status == 'validated'"
prompt: "Validate the following order: {{order}}"
```

Both `#var.property …` (plain framework SpEL form) and `spel:var.property …` (the prefix the
natural-language compiler emits, e.g. `"spel:email.sender.contains('Richard Beck')"`) appear in the
module. When hand-writing YAML prefer the plain `#var` form; the `spel:` prefix is what
`compileAction`/`compileAgent` produce.

### Multi-input action

```yaml
stepType: action
name: compareDocuments
description: Compare two documents and produce a diff summary
inputTypeNames:
  - Document
  - ReferenceDocument
outputTypeName: ComparisonResult
prompt: |
  Compare the following documents and summarize their differences:

  Document 1: {{document}}
  Document 2: {{referenceDocument}}

  Provide a structured comparison.
```

## Goal spec (`stepType: goal` → `GoalSpec`)

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `stepType` | string | `goal` | Discriminator |
| `name` | string | — | Goal name |
| `description` | string | — | What achieving the goal means |
| `outputTypeName` | string | — | The type whose presence satisfies the goal; resolved against the data dictionary, falling back to a `DynamicType` of that name |
| `export` | boolean | `false` | When true the goal is published locally with `UserInput` as starting input, callable by the chat LLM via `GoalTool` |

```yaml
stepType: goal
name: generateReport
description: Generate a complete report from analysis
outputTypeName: Report
```

The emitted goal binds its input as `IoBinding(<decapitalized outputTypeName>, outputTypeName)`.

## Variable naming

`variableNameFor(typeName)` = strip package, decapitalize first letter:

- `UserInput` → `userInput`
- `com.example.ReferenceDocument` → `referenceDocument`
- `ResearchResults` → `researchResults`

Prompts must use exactly these names; there is no way to rename a binding in YAML.

## Custom step types (polymorphic `stepType`)

`StepSpec` uses a custom Jackson type-id resolver (`NameOrClassTypeIdResolver`), resolution order:

1. Short names from `@JsonSubTypes` on the interface (`action`, `goal`)
2. Names registered via `registerSubtypes()` / annotated `@JsonTypeName`
3. **Fully qualified class name** — any `StepSpec` implementation on the classpath works with no
   registration:

```yaml
stepType: com.example.MyCustomExecutor
name: doThing
...
```

To register additional subtypes with the built-in YAML repository:

```kotlin
YmlStepSpecRepository(
    dir = "/path/to/steps",
    additionalSubtypes = listOf(MyCustomExecutor::class.java),
)
```

Errors you'll see: `Unknown type id '<id>'. Known names: [...]. You can also use a fully qualified
class name.` — or, for a dotted id whose class isn't on the classpath, `Type id '<id>' looks like a
class name but was not found on the classpath.`

A custom spec implements `StepSpec<T : AgentSystemStep>` with `emit(StepSpecContext): T` returning
an executable `Action`/`Goal` (see `runtime-execution.md` for what `emit` receives).

## Serialization behavior (save)

- Output is indented YAML with the type id written as a normal `stepType` property
  (`USE_NATIVE_TYPE_ID` disabled), so saved files are the same human-editable format shown above.
- Saving twice with the same `name` overwrites `<name>.yml` — two different steps sharing a name
  collide.
