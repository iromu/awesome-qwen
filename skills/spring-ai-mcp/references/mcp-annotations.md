# MCP Annotations Reference

Verified against Spring AI `v2.1.0` (annotation sources in
`mcp/mcp-annotations`, package `org.springframework.ai.mcp.annotation`).
All annotations live in that package; `@McpIcon`, `McpClientCapability` and the
`CacheScope` type used by `@McpResource` are new in 2.1.0.

## @McpTool

Mark a method as an MCP tool with automatic JSON schema generation.

### Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `name` | method name | Tool identifier |
| `description` | method name | Human-readable description |
| `title` | `""` | Intended for UI/end-user contexts |
| `generateOutputSchema` | `false` | Auto-generate JSON output schema for non-primitive returns |
| `annotations` | `@McpAnnotations(...)` | Hints for clients |
| `icons` | `{}` | Optional `@McpIcon` entries published in the tool definition (new in 2.1.0) |
| `requiredCapabilities` | `{}` | `McpClientCapability` values the tool cannot work without (new in 2.1.0) |

`requiredCapabilities` is checked **before the method runs** on a modern server
(`protocol=MODERN`): a request that does not declare one of the capabilities is refused
with JSON-RPC error `-32021 Missing required client capability`. Legacy and stateless
servers ignore the attribute with a warning.

### Tool Annotations (Hints)

`McpAnnotations` is **nested** inside `McpTool` — there is no package-level
`org.springframework.ai.mcp.annotation.McpAnnotations` to import. Reference it through
the enclosing annotation, as `@McpTool(annotations = @McpAnnotations(...))`:

| Hint | Default | Description |
|------|---------|-------------|
| `title` | `""` | Human-readable title |
| `readOnlyHint` | `false` | Tool does not modify environment |
| `destructiveHint` | `true` | Tool may perform destructive updates |
| `idempotentHint` | `false` | Same args = same effect |
| `openWorldHint` | `true` | Tool may interact with external entities |

`@McpResource` declares its own separate nested `McpAnnotations` with a different
shape — `Role[] audience()`, `String lastModified()`, `double priority()` — so the
two are not interchangeable.

### Example

```java
@McpTool(name = "calculate-area", description = "Calculate rectangle area",
         generateOutputSchema = true,
         annotations = @McpTool.McpAnnotations(
             title = "Rectangle Area Calculator",
             readOnlyHint = true, destructiveHint = false, idempotentHint = true))
public AreaResult calculateRectangleArea(
        @McpToolParam(description = "Width", required = true) double width,
        @McpToolParam(description = "Height", required = true) double height) {
    return new AreaResult(width * height, "square units");
}
```

### With Request Context

```java
@McpTool(name = "process-data", description = "Process data with context")
public String processData(McpSyncRequestContext context,
        @McpToolParam(description = "Data", required = true) String data) {
    context.info("Processing: " + data);
    context.progress(p -> p.progress(0.5).total(1.0).message("Processing..."));
    return "Processed: " + data.toUpperCase();
}
```

> **Modern servers skip this shape.** On `protocol=MODERN` there is no session to call
> back on, so methods declaring `McpSyncRequestContext`, `McpAsyncRequestContext` or a
> server exchange are skipped with a warning. Declare `McpModernRequestContext` (and, for
> progress, the SDK `McpSyncNotifier` / `McpAsyncNotifier`) instead — see the
> "Modern Server Surface" section below.

### @McpToolParam

Declares only `required` (default `true`), `description` and — new in 2.1.0 — `header`
(default `false`). It has **no** `defaultValue` and **no** `name` attribute, so a
parameter default has to be applied inside the method body.

`header = true` marks the parameter's schema with `x-mcp-header: <name>`: Streamable
HTTP clients then also send it as the `Mcp-Param-<name>` header, which the modern
transports hand to the SDK. A call that omits the header, or whose header disagrees with
the argument, is rejected with `-32020` — the header becomes mandatory for that tool.
Only parameters whose schema type is `string`, `integer` or `boolean` (including enums)
may set it; other types are rejected at startup. The schema keyword is defined by the
2026-07-28 revision, but the schema generator is shared, so legacy and stateless servers
publish it too, and the type restriction applies at startup on every server kind.

## @McpIcon and McpClientCapability (new in 2.1.0)

`@McpIcon` (target `ANNOTATION_TYPE` — only usable nested inside another annotation)
declares `String src()` (required), `String mimeType()` (default `""`),
`String[] sizes()` (default `{}`) and `String theme()` (default `""`):

```java
@McpTool(name = "docs", description = "Open docs",
        icons = @McpIcon(src = "icon.png", mimeType = "image/png",
                sizes = {"48x48"}, theme = "light"))
```

`McpClientCapability` is an enum with `ELICITATION_FORM`, `ELICITATION_URL`, `SAMPLING`,
`ROOTS` — the client capabilities a method cannot work without (see `requiredCapabilities`
above). A programmatic definition declares them with the SDK's `ClientCapabilities`;
`McpSyncTool`/`McpSyncPrompt` take them via `of(definition, requiredCapabilities, handler)`.

### Dynamic Schema

```java
@McpTool(name = "flexible-tool", description = "Process dynamic schema")
public CallToolResult processDynamic(CallToolRequest request) {
    Map<String, Object> args = request.arguments();
    return CallToolResult.builder()
        .addTextContent("Processed " + args.size() + " args")
        .build();
}
```

## @McpResource

Provide access to resources via URI templates.

### Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `uri` | `""` | URI or URI template with `{varName}` |
| `name` | `""` | Programmatic identifier |
| `title` | `""` | Human-readable name |
| `description` | `""` | Resource description |
| `mimeType` | `"text/plain"` | MIME type |
| `ttlMs` | `0` | How long clients may cache the read result (ms); only transmitted by the modern server, ignored with a warning otherwise (new in 2.1.0) |
| `cacheScope` | `CacheScope.PRIVATE` | Whether a cached read result may be shared across authorization contexts (`PUBLIC`) or not (`PRIVATE`); modern server only (new in 2.1.0) |
| `icons` | `{}` | Optional `@McpIcon` entries (new in 2.1.0) |
| `size` | `-1` | Size of the resource content in bytes when known; `-1` leaves it unset (new in 2.1.0) |
| `requiredCapabilities` | `{}` | `McpClientCapability` values the resource cannot work without; `-32021` on the modern server, ignored with a warning on legacy (new in 2.1.0) |

`CacheScope` is `io.modelcontextprotocol.modern.McpSchema.CacheScope` (SDK 2.2.0) —
import it from the **modern** schema, not the legacy `io.modelcontextprotocol.spec`
one. Static cache hints on the annotation are applied to every legacy return value the
callback converts; a method returning a modern `ReadResourceResult` keeps the hints it
built itself (`.ttlMs(...)`, `.cacheScope(...)` on the builder).

### Example

```java
@McpResource(uri = "config://{key}", name = "Configuration", description = "App config")
public String getConfig(String key) {
    return configData.get(key);
}

@McpResource(uri = "user-profile://{username}", name = "User Profile")
public ReadResourceResult getUserProfile(String username) {
    String profileData = loadUserProfile(username);
    return ReadResourceResult.builder(List.of(
        new TextResourceContents("user-profile://" + username, "application/json", profileData)
    )).build();
}
```

## @McpPrompt

Generate prompt messages for AI interactions.

### Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `name` | `""` | Unique identifier |
| `title` | `""` | Human-readable name |
| `description` | `""` | Description |
| `icons` | `{}` | Optional `@McpIcon` entries (new in 2.1.0) |
| `requiredCapabilities` | `{}` | `McpClientCapability` values the prompt cannot work without; `-32021` on the modern server, ignored with a warning on legacy (new in 2.1.0) |

Prompt arguments use `@McpArg`, which accepts `name`, `description`, `required`
(default `false`) and — new in 2.1.0 — `title`, a display name for the argument.
Reserve `@McpArg` for `@McpPrompt` parameters; `@McpTool` parameters use `@McpToolParam`.

### Example

```java
@McpPrompt(name = "greeting", description = "Generate a greeting")
public GetPromptResult greeting(
        @McpArg(name = "name", description = "User's name", required = true) String name) {
    String message = "Hello, " + name + "! How can I help?";
    return GetPromptResult.builder(List.of(
        new PromptMessage(Role.ASSISTANT, TextContent.builder(message).build())
    )).description("Greeting").build();
}
```

## @McpComplete

Provide auto-completion for prompts and resource URIs.

### Example

```java
@McpComplete(prompt = "city-search")
public List<String> completeCityName(String prefix) {
    return cities.stream()
        .filter(city -> city.toLowerCase().startsWith(prefix.toLowerCase()))
        .limit(10)
        .toList();
}

@McpComplete(uri = "config://{key}")
public List<String> completeConfigKey(String prefix) {
    return configKeys.stream()
        .filter(key -> key.startsWith(prefix))
        .limit(10)
        .toList();
}
```

> **Modern servers bind completions to their prompt or template.** On
> `protocol=MODERN` the named prompt must be an `@McpPrompt` method and the URI an
> `@McpResource` URI template, or the application fails to start; a static resource has
> no variables, so naming its URI fails as well. One method completes every argument of
> its prompt or template (read the argument from `CompleteRequest.argument().name()`),
> and a completion whose prompt or template method is skipped is skipped too, with a
> warning. The server answers `-32602` for an unknown prompt/template or an argument it
> does not declare.

## Client Annotations

> **Modern connections (2.1.0).** The same client annotation methods serve legacy and
> modern connections — one method can answer a legacy and a modern server. On a modern
> connection: `@McpElicitation` and `@McpProgress` methods are set for each tool call
> and may take that call's `ToolContext` as an additional parameter;
> `@McpToolListChanged` / `@McpPromptListChanged` / `@McpResourceListChanged` methods
> are called only for a connection that sets `listen=true` (otherwise a startup warning);
> and **`@McpSampling` and `@McpLogging` are never called** — the modern client supports
> neither sampling nor logging (startup warning for methods that name a modern
> connection). See `mcp-client-boot-starter-docs` "Modern Connections" via
> `mcp-customization.md`.

### @McpLogging

Handle logging notifications from MCP servers.

```java
@McpLogging(clients = "my-server")
public void handleLogging(LoggingMessageNotification notification) {
    System.out.println(notification.level() + " - " + notification.data());
}
```

### @McpSampling

Handle LLM sampling requests from MCP servers.

```java
@McpSampling(clients = "llm-server")
public CreateMessageResult handleSampling(CreateMessageRequest request) {
    String response = generateLLMResponse(request);
    return CreateMessageResult.builder(Role.ASSISTANT, response, "gpt-4").build();
}
```

### @McpElicitation

Handle user elicitation requests from MCP servers. Uses the builder pattern
with `Action.ACCEPT` or `Action.DECLINE`.

On a **modern** connection an elicitation is not a server-initiated request: the server
answers the tool call with the input it needs (`InputRequiredResult`), the client calls
the handler, and the tool call is retried with the answer. A method may take the legacy
schema types (`io.modelcontextprotocol.spec.McpSchema`) or the modern ones
(`io.modelcontextprotocol.modern.McpSchema`); conversion happens both ways with two
limits — a legacy-typed method answers form elicitation but **not** URL elicitation
requests of a modern connection (the legacy `ElicitUrlRequest` needs an `elicitationId`
the modern protocol does not have; take the modern `ElicitUrlRequest` or `ElicitRequest`
for those), and a legacy `ElicitResult`'s `_meta` is not sent to a modern server. A
method taking the general `ElicitRequest` stands for both kinds and must be the only
elicitation method of the connections it names. The handler may take the call's
`ToolContext` (see the note at "Client Annotations" above).

```java
@McpElicitation(clients = "interactive-server")
public ElicitResult handleElicitation(ElicitRequest request) {
    Map<String, Object> data = presentFormToUser(request.requestedSchema());
    if (data != null) {
        return ElicitResult.builder()
            .action(Action.ACCEPT)
            .message("User accepted")
            .requestedSchema(data)
            .build();
    }
    return ElicitResult.builder()
        .action(Action.DECLINE)
        .message("User declined")
        .build();
}
```

### @McpProgress

Handle progress notifications from MCP servers. The `ProgressNotification` type
provides `progress()` (0.0–1.0) and `message()` fields.

```java
@McpProgress(clients = "my-server")
public void handleProgress(ProgressNotification notification) {
    System.out.println(String.format("%.2f%% - %s",
        notification.progress() * 100, notification.message()));
}
```

### @McpToolListChanged, @McpResourceListChanged, @McpPromptListChanged

Handle list change notifications from MCP servers that declare the `listChanged`
capability. When a server's tool, resource, or prompt list changes, it sends a
notification to connected clients.

**MCP Spec Context:** Servers that declare the `listChanged` capability in their
`capabilities` during initialization will send these notifications whenever their
corresponding list is modified. Clients should implement handlers to react to
these changes (e.g., refresh caches, update registries).

```java
@McpToolListChanged(clients = "tool-server")
public void handleToolsChanged(List<McpSchema.Tool> tools) {
    toolRegistry.updateTools(tools);
}

@McpResourceListChanged(clients = "resource-server")
public void handleResourcesChanged(List<McpSchema.Resource> resources) {
    resourceCache.clear();
    resources.forEach(resourceCache::register);
}

@McpPromptListChanged(clients = "prompt-server")
public void handlePromptsChanged(List<McpSchema.Prompt> prompts) {
    promptCatalog.updatePrompts(prompts);
}
```

## Special Parameters

### McpSyncRequestContext / McpAsyncRequestContext

Unified context for stateful operations. Provides:
- `info()`, `warn()`, `error()` — Logging
- `progress()` — Progress notifications
- `ping()` — Health check
- `sampling()` — LLM sampling
- `elicitation()` — User elicitation
- `roots()` — Filesystem roots access

### McpTransportContext

Lightweight context for stateless operations. Access via:
```java
@McpTool
public String tool(McpTransportContext context) {
    Map<String, Object> data = context.get();
    return "Got " + data.size() + " context items";
}
```

### McpMeta

`McpMeta` is a **record** (`record McpMeta(Map<String, Object> meta)`), not an
annotation — write it as a parameter type, without an `@`. Its single component gives
you the request's `_meta` map:
```java
@McpTool
public String tool(McpMeta meta) {
    return "Trace: " + meta.meta().get("trace-id");
}
```

### @McpProgressToken

Injected progress token, excluded from JSON schema. Use this parameter to track
progress for a specific tool call:

```java
@McpTool
public String tool(@McpProgressToken String token) {
    // Use token for progress tracking
    return "Done";
}
```

### Reactive Handler Methods (`spring.ai.mcp.client.type=ASYNC`)

With the asynchronous client type the client handler methods are reactive: an
elicitation method returns a `Mono` of its result and a progress method returns
`Mono<Void>`; list-changed methods return `Mono<Void>` and may take the list in the
schema type of either protocol. `StructuredElicitResult<T>` (same package as the request
contexts) carries a typed content map — the legacy-type example in the async docs is
`Mono<StructuredElicitResult<Confirmation>>`, which answers form requests only; a method
taking the modern `ElicitRequest` answers form and URL requests. A synchronous method
that names an asynchronous modern connection is reported with a warning at startup.

## Modern Server Surface (protocol=MODERN, new in 2.1.0)

The same annotated beans are served by a modern server; legacy `McpSchema`-typed results
are converted to the modern schema on the way out, so one set of beans serves both
server generations. Modern-only parameters and return types (all SDK
`io.modelcontextprotocol.modern.*` types unless noted):

| Primitive | Modern parameters | Modern return types |
|-----------|-------------------|---------------------|
| `@McpTool` | `McpModernRequestContext`, `McpRequestContext`, `McpSyncNotifier`, `CallToolRequest` | `CallToolOutcome` (`CallToolResult` or `InputRequiredResult`) |
| `@McpResource` | `McpModernRequestContext`, `McpRequestContext`, `McpSyncNotifier`, `ReadResourceRequest` | `ReadResourceOutcome` (`ReadResourceResult` with `ttlMs`/`cacheScope`, or `InputRequiredResult`) |
| `@McpPrompt` | `McpModernRequestContext`, `McpRequestContext`, `McpSyncNotifier`, `GetPromptRequest` | `GetPromptOutcome` (`GetPromptResult` or `InputRequiredResult`) |
| `@McpComplete` | `McpModernRequestContext`, `McpRequestContext`, `CompleteRequest` | `CompleteResult` |

- **Request context:** `McpModernRequestContext` gives protocol version, client
  capabilities and info, request `_meta`, progress token, transport context and the
  multi round-trip fields (`inputResponses()`, `inputResponse(key, type)` — `null` on
  the first call). Nothing in it blocks; `McpModernSyncRequestContext` is an alias sync
  methods may declare instead.
- **Streaming:** declaring the SDK `McpSyncNotifier` (or `McpAsyncNotifier` on
  `type=ASYNC`) makes the response a `text/event-stream`; progress is delivered only
  when the request carried a `progressToken`. A method without the notifier is a plain
  result. Completions are always plain results.
- **Multi round-trip requests:** return an `InputRequiredResult` (with
  `.elicit(key, form)` and `.requestState(...)`) to ask the client for input; the client
  retries with `inputResponses`. Check the `ElicitResult` action before acting — the
  user may decline or cancel.
- **Async type:** `type=ASYNC` serves `Mono`/`CompletableFuture`/`CompletionStage`/
  `Publisher` returns; a method declared to return a `Flux` fails at startup (one result
  per request — return `Mono<List<String>>` instead). Plain blocking returns are also
  accepted (run via `McpModernAsyncUtils.fromBlocking`: calling thread on WebMVC,
  `boundedElastic` otherwise). The sync server skips methods with an asynchronous return
  type with a warning; a method declaring the notifier of the other programming model is
  skipped with a warning.
- **Runtime changes:** each primitive is served by an SDK repository bean
  (`McpSyncToolRepository` etc.; in-memory defaults `InMemorySync*Repository`, async
  twins on `type=ASYNC`). Annotated methods and `ToolCallback`s reach the server as list
  beans (`List<McpSyncTool>` etc.) that feed those repositories; define your own
  repository bean to back a primitive with your own store or filter per caller.
