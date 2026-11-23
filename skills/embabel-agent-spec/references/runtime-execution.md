# Runtime Execution Model

What actually happens when a YAML-declared action runs. Grounded in
`PromptedActionSpecAction` (the executable emitted by `PromptedActionSpec.emit`).

## From spec to executable

`PromptedActionSpec.emit(stepContext)` builds a `PromptedActionSpecAction` with:

- **inputs**: `IoBinding(variableNameFor(t), t)` for every `inputTypeNames` entry
- **outputs**: a single `IoBinding(variableNameFor(outputTypeName), outputTypeName)`
- **pre/post/cost/value/canRerun**: passed through to the framework's `AbstractAction`
- **toolGroups**: `ToolGroupRequirement(role)` per entry
- **resolvedTools / resolvedReferences**: `tools`/`references` names looked up in
  `StepSpecContext.tools` / `.availableReferences` — **missing names are dropped silently**
  (`mapNotNull`), they do not fail emission
- **domainTypes**: the data dictionary's domain types from the context

`GoalSpec.emit` resolves `outputTypeName` against the data dictionary (fallback: a bare
`DynamicType` with that name) and produces a framework `Goal` whose single input binding is the
decapitalized output variable name.

## Execution: prompt → LLM → blackboard

1. Build the **template model** (below).
2. Render `prompt` with the platform's `renderLiteralTemplate` (Jinja-style `{{var}}`).
3. Configure the runner: `context.ai().withLlm(spec.llm).withId("action:<name>")`, plus
   `.withToolGroups(...)`, `.withTools(...)` when tools resolved, `.withReferences(...)` when
   references resolved.
4. Call the LLM according to the resolved output type and write the result to the blackboard under
   the output variable name.

### Output-type resolution order

`resolved = domainTypes.findTypeByNameOrSimpleName(outputTypeName) ?: resolveJvmOutputType(name)`

1. Match against the action's known domain types (FQN or simple name).
2. Fallback: `Class.forName(outputTypeName)` as a `JvmType` — covers YAML loaded before the
   platform fully knows the type.
3. Neither → `IllegalArgumentException: Output type '<name>' not found in agent schema types.`

### The three execution paths

| Resolved as | Call | Blackboard value |
|---|---|---|
| `JvmType` | `createObject(prompt, clazz)` | typed instance of that class |
| `DynamicType` | `generateText` with a JSON-schema prompt contributor | parsed **`Map`** — not a typed object |
| literal `"void"` | plain `generateText` | raw `String` under variable name `void` |

Dynamic-type path details:

- The schema comes from `processContext.agentProcess.agent.dynamicTypes` (looked up by name or
  simple name) via `JsonSchemaGenerator`, with a fixed contributor: "Return only JSON. DO NOT
  INCLUDE \`\`\` or any other formatting. Your response must adhere to the following JSON schema:
  …".
- `JsonSchemaGenerator` emits flat `{"type":"object","properties":{name:{type}}, "required":[...]}`
  from `ValuePropertyDefinition`s and **throws** if any property is a
  `DomainTypePropertyDefinition` (nested object schemas unsupported).
- The LLM answer is parsed with `jacksonObjectMapper().readValue(result, Map::class.java)` —
  malformed JSON fails the action.

## Template model (what `{{…}}` can see)

Built in `templateModel(processContext)`:

1. **Base**: every blackboard binding
   (`processContext.blackboard.expressionEvaluationModel()`) — so even undeclared values (e.g.
   dynamic-type payload maps) are reachable in prompts.
2. **Declared inputs override**: each declared input's value from the blackboard; if the value is a
   `DomainInstance` (pack-declared signals, dynamic projections), the **`properties` map** is put
   in place of the carrier object. This is what makes `{{ hubSpotContactCreated.email }}` walk to
   `signal.properties["email"]` — Jinja bean introspection on the carrier JVM class would
   otherwise substitute blank. (Carrier identity is preserved everywhere else — planner matching,
   dedup, persistence — only the template boundary is flattened.)
3. **`userInput` special case**: the last `UserInput` on the blackboard is always bound as
   `userInput`, whatever it's keyed as.
4. A declared input **missing** from the blackboard throws
   `IllegalArgumentException: Input variable '<name>' not found in process context.`

## Export: calling steps from the chat LLM

- **Action `export: true`** — a goal is auto-generated for the action so it can be invoked directly
  as a tool by the chat LLM. This is the YAML analogue of `@AchievesGoal`.
- **Goal `export: true`** — the goal is published with `Export(local = true, startingInputTypes =
  setOf(UserInput::class.java))`, i.e. callable through `com.embabel.agent.tools.agent.GoalTool`
  starting from raw user input.

## BackgroundMessage — the "notify the user" output

`com.embabel.agent.spec.model.BackgroundMessage` is an `AssistantMessage` subclass described as
"Assistant message from background: Use to notify user if that appears to be the goal of the
action". Deserialization accepts either `content` or chat `parts` (text parts concatenated); an
empty both is rejected. Inherited message fields (`role`, `name`, `timestamp`, `awaitable`,
`assets`) are ignored.

Why it matters: the compiler's own prompt instructs the LLM that when an action's purpose is to
notify the user or generate a message, its `outputTypeName` should be
`com.embabel.agent.spec.model.BackgroundMessage` and the prompt should generate the message
content. Because platform actions consume message types, emitting this type chains the YAML action
into the platform's delivery machinery. Hand-written YAML should do the same for notification
steps.

## Referenced input properties

`referencedInputProperties(variable)` returns an empty set — the module does not do property-level
input analysis of prompts; property requirements aren't inferred from `{{var.prop}}` usage.
