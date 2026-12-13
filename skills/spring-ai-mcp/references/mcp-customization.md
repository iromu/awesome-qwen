# MCP Customization Reference

Verified against Spring AI `v2.1.0` (sources in `mcp/common` and the MCP autoconfigure
modules; the four specialized server customizers carry `@Deprecated(since="2.1.0",
forRemoval=true)` in source).

## McpToolFilter (legacy connections)

Filter discovered MCP tools per connection. Implement `McpToolFilter` as a Spring
component to control which tools are registered for which clients. It is a
`BiPredicate<McpConnectionInfo, McpSchema.Tool>`:

```java
@Component
public class CustomMcpToolFilter implements McpToolFilter {

    @Override
    public boolean test(McpConnectionInfo connectionInfo, McpSchema.Tool tool) {
        // Filter logic — return true to include, false to exclude
        return true;
    }
}
```

The filter is invoked by `SyncMcpToolCallbackProvider` and
`AsyncMcpToolCallbackProvider` during tool registration. Only **one** `McpToolFilter`
bean should be defined; combine several criteria into one composite filter.

### Example: Block Admin Tools for Non-Authenticated Clients

```java
@Component
public class AdminToolFilter implements McpToolFilter {

    @Override
    public boolean test(McpConnectionInfo connectionInfo, McpSchema.Tool tool) {
        if (tool.name().startsWith("admin-")) {
            return connectionInfo.clientCapabilities() != null
                && connectionInfo.clientCapabilities().tools() != null;
        }
        return true;
    }
}
```

## McpConnectionInfo (legacy) / McpModernConnectionInfo (modern)

`McpConnectionInfo` is a record with exactly **three** components (do not invent the
others — `connectionName`, `serverInfo` and `serverCapabilities` do not exist):

```java
public record McpConnectionInfo(
    McpSchema.ClientCapabilities clientCapabilities,
    McpSchema.Implementation clientInfo,
    @Nullable McpSchema.InitializeResult initializeResult) {}
```

| Field | Type | Description |
|-------|------|-------------|
| `clientCapabilities` | `McpSchema.ClientCapabilities` | The client's declared capabilities |
| `clientInfo` | `McpSchema.Implementation` | Client name and version |
| `initializeResult` | `McpSchema.InitializeResult` (nullable) | The initialization result from the server |

Modern connections have no initialize result; their filter/predicate receives
`McpModernConnectionInfo`, a record of `(String name, Implementation clientInfo)` —
`name` is the connection name from configuration.

## McpToolNamePrefixGenerator (legacy)

Control how MCP tool names are prefixed when registered as Spring AI tools. Without a
custom bean the starter uses `DefaultMcpToolNamePrefixGenerator`, which keeps tool names
unique across connections. A custom bean replaces it:

```java
@Component
public class CustomPrefixGenerator implements McpToolNamePrefixGenerator {
    @Override
    public String prefixedToolName(McpConnectionInfo info, McpSchema.Tool tool) {
        return info.clientInfo().name() + "_" + tool.name();
    }
}
```

`McpToolNamePrefixGenerator.noPrefix()` returns the identity generator.

## Modern Tool Filtering and Naming (new in 2.1.0)

Modern connections use separate types — `McpToolFilter` / `McpToolNamePrefixGenerator`
take legacy types and **do not apply** to modern connections:

- `McpModernToolFilter` — `BiPredicate<McpModernConnectionInfo, Tool>` deciding which
  tools of the modern connections are exposed. `McpModernToolFilter.acceptAll()` exposes
  everything. **If a `McpToolFilter` bean exists and the application has a modern
  connection, a `McpModernToolFilter` bean is required or startup fails.**
- `McpModernToolNamePrefixGenerator` — names modern tools `<connection>_<tool>` by
  default (`connectionPrefix()`; characters outside tool names are removed, hyphens
  become underscores; names over `MAX_TOOL_NAME_LENGTH` (64) keep their beginning and
  end in eight derived characters). `noPrefix()` drops the prefix. A custom legacy
  `McpToolNamePrefixGenerator` without a modern counterpart logs a warning and the
  modern tools keep their default names.

Define a **single** bean of each modern type; several beans fail startup unless one is
`@Primary`. Two tools that end up with the same name across legacy and modern tools
together fail tool resolution with an `IllegalStateException`.

```java
@Bean
McpModernToolFilter modernToolFilter() {
    return (connection, tool) ->
        !(connection.name().equals("tickets") && tool.name().startsWith("admin_"));
}
```

## McpToolsChangedEvent (legacy connections only)

Spring event published when tools change on a legacy MCP connection:

```java
@Component
public class ToolChangeHandler {

    @EventListener
    public void onToolsChanged(McpToolsChangedEvent event) {
        var tools = event.getTools();
        System.out.println("Tools changed on " + event.getConnectionName() + ": " + tools.size() + " tools");
    }
}
```

`getConnectionName()` and `getTools()` are the only accessors. The event — and
`invalidateCache()` of the tool callback provider — applies to **legacy clients only**;
modern connection listings are dropped by the listen stream instead (see below).

## Server Customizers

Since **2.1.0** the single server-side interface is:

```java
@FunctionalInterface
public interface McpServerCustomizer<B> {
    void customize(B builder);
}
```

The specialized interfaces `McpSyncServerCustomizer`, `McpAsyncServerCustomizer`,
`McpStatelessSyncServerCustomizer` and `McpStatelessAsyncServerCustomizer` are
**`@Deprecated(since="2.1.0", forRemoval=true)`**; each now simply extends
`McpServerCustomizer` with its specification type, so existing beans keep matching but
new code should use the generic interface. All matching customizer beans are applied,
ordered by `@Order` / `Ordered`. The type argument must match **exactly** —
`SyncSpecification<?>` rather than a subtype — otherwise the customizer is not applied:

| Component | Customizer type argument |
|-----------|--------------------------|
| Sync server | `McpServer.SyncSpecification<?>` |
| Async server | `McpServer.AsyncSpecification<?>` |
| Stateless sync server | `McpServer.StatelessSyncSpecification` |
| Stateless async server | `McpServer.StatelessAsyncSpecification` |
| Modern server | `io.modelcontextprotocol.modern.server.McpServer.Builder` |
| Modern WebMVC transport | `WebMvcModernServerTransport.Builder` |
| Modern WebFlux transport | `WebFluxMcpTransport.Builder` |
| Streamable-HTTP WebMVC transport | `WebMvcStreamableServerTransportProvider.Builder` |
| Streamable-HTTP WebFlux transport | `WebFluxStreamableServerTransportProvider.Builder` |
| Stateless WebMVC transport | `WebMvcStatelessServerTransport.Builder` |
| Stateless WebFlux transport | `WebFluxStatelessServerTransport.Builder` |
| SSE WebMVC transport | `WebMvcSseServerTransportProvider.Builder` |
| SSE WebFlux transport | `WebFluxSseServerTransportProvider.Builder` |

(The specification types are nested classes of the SDK's
`io.modelcontextprotocol.server.McpServer`; the transport builders are Spring AI's.)

```java
@Bean
McpServerCustomizer<McpServer.StatelessSyncSpecification> statelessCustomizer() {
    return builder -> builder.requestTimeout(Duration.ofSeconds(30));
}

// Transport metadata (e.g. an Authorization header) via a transport customizer —
// unlike replacing the transport bean, this keeps the values the auto-configuration
// derives from spring.ai.mcp.server properties:
@Bean
McpServerCustomizer<WebMvcStreamableServerTransportProvider.Builder> transportCustomizer() {
    return builder -> builder.contextExtractor(serverRequest -> {
        String authorization = serverRequest.headers().firstHeader("Authorization");
        return authorization == null ? McpTransportContext.EMPTY
            : McpTransportContext.create(Map.of("authorization", authorization));
    });
}
```

A customizer keeps the auto-configured values (endpoint, keep-alive interval); replacing
the transport bean wholesale loses them.

### Modern-server extension points (new in 2.1.0)

- `McpServerCustomizer<McpServer.Builder>` (modern SDK `McpServer`) — add extension
  features or replace the request state codec; `restrictSubscriptions(...)` narrows
  resource subscriptions per caller.
- A `RequestStateCodec` bean replaces the HMAC codec configured from
  `spring.ai.mcp.server.modern.request-state-secret/-ttl`
  (`HmacRequestStateCodec.builder().principalExtractor(...)` binds the sealed state to
  the caller).
- A `ServerHttpHeaderValidator` bean replaces the default
  `DefaultServerTransportSecurityValidator` (which allows no origin → `403` on any
  `Origin` header); `ServerHttpHeaderValidator.NOOP` turns the check off.
- The `McpTransportContext` handlers see is **empty by default** on the modern server:
  a `McpTransportContextExtractor<ServerRequest>` bean derives it from the request;
  `McpTransportContexts.fromHeaders(List.of("X-Role"), request.headers().asHttpHeaders()::get)`
  copies named headers, and `McpTransportContexts.header(ctx, name)` reads them. On
  WebMVC the extractor can resolve the caller from `ServerRequest.principal()`; on
  WebFlux the principal is a `Mono` and cannot be resolved there without blocking. A
  header is only as trustworthy as whatever sets it — keep header-based filtering behind
  a gateway or security filter that overwrites it after authentication.
- Per-caller tool listings: define your own `McpSyncToolRepository` (or async twin) bean
  that wraps the in-memory repository built from the same list beans
  (`ObjectProvider<List<McpSyncTool>>`), filtering `list`/`find`; return caller-dependent
  pages with `cacheScope: PRIVATE`. A wrapper must delegate the SDK default methods
  `supportsCompletion()` and (resource repository) `findTemplate` or it silently turns
  completion off. A repository bean makes the in-memory default back off for that
  primitive.

## Client Customizers

`McpClientCustomizer<B>` (`org.springframework.ai.mcp.customizer`) is
`void customize(String name, B componentBuilder)` — `name` is the connection name.
There is no plain `McpCustomizer` type.

### Legacy connections: SyncSpec / AsyncSpec

```java
@Component
public class CustomSyncClientCustomizer implements McpClientCustomizer<McpClient.SyncSpec> {
    @Override
    public void customize(String name, McpClient.SyncSpec spec) {
        spec.requestTimeout(Duration.ofSeconds(30));
        spec.roots(roots);
        spec.sampling((request) -> { /* handle sampling */ });
        spec.elicitation((request) -> { /* handle elicitation */ });
        spec.progressConsumer((progress) -> { /* handle progress */ });
        spec.toolsChangeConsumer((tools) -> { /* handle tools change */ });
        spec.resourcesChangeConsumer((resources) -> { /* handle resources change */ });
        spec.promptsChangeConsumer((prompts) -> { /* handle prompts change */ });
        spec.loggingConsumer((log) -> { /* handle logging */ });
    }
}
```

`McpClient.SyncSpec` / `AsyncSpec` are the legacy SDK spec types
(`io.modelcontextprotocol.client.McpClient`); `build()` yields `McpSyncClient` /
`McpAsyncClient` directly (no trailing `.sync()`).

### Modern connections: SyncBuilder / AsyncBuilder (new in 2.1.0)

For `protocol: MODERN` connections the builder types are
`McpClient.SyncBuilder` / `McpClient.AsyncBuilder` of
`io.modelcontextprotocol.modern.client.McpClient`. The customizer runs when a client is
built (with `client-scope=PER_REQUEST` once per request) and sets the
`transportContextProvider` supplying the caller:

```java
@Bean
McpClientCustomizer<McpClient.SyncBuilder> callerCustomizer() {
    return (connectionName, builder) -> {
        McpTransportContext caller = McpTransportContext.create(Map.of("user", CurrentUser.name()));
        builder.transportContextProvider(() -> caller);
    };
}

@Bean
McpHttpRequestCustomizer accessTokenCustomizer(TokenService tokens) {
    return McpHttpRequestCustomizer.fromSync((request, headers, context) ->
        headers.set("Authorization", "Bearer " + tokens.accessToken((String) context.get("user"))));
}
```

`McpHttpRequestCustomizer` beans (SDK modern client transport package) are added to the
transport of every modern connection and turn the context into HTTP headers; they apply
to both client types. A `McpHttpAuthorizationErrorHandler` bean decides whether a `401` /
`403` answer is retried; without one it fails the call.

With `client-scope=SHARED` the customizers run once at startup, so the
`transportContextProvider` must read the caller per call and cannot capture it. Do not
share a client between callers of a server that answers them differently (a shared
client may keep and replay another caller's private tool listing).

The full modern bean table (sync → async counterparts):

| Purpose | `type=SYNC` | `type=ASYNC` |
|---------|-------------|--------------|
| Customize each client | `McpClientCustomizer<McpClient.SyncBuilder>` | `McpClientCustomizer<McpClient.AsyncBuilder>` |
| Select the client per request (`client-scope=CUSTOM`) | `SyncModernMcpClientScope` bean | `AsyncModernMcpClientScope` bean |
| Customize each tool call (with its `ToolContext`) | `SyncModernMcpToolCallCustomizer` bean | `AsyncModernMcpToolCallCustomizer` bean |
| Supply the caller of a request | `transportContextProvider` on the client | `AsyncModernMcpTransportContextProvider` bean |
| Hear about server-reported changes | `SyncModernMcpChangeListener` bean | `AsyncModernMcpChangeListener` bean |
| Keep the listen streams open | `SyncModernMcpChangeSubscriber` bean | `AsyncModernMcpChangeSubscriber` bean |

`McpModernToolFilter`, `McpModernToolNamePrefixGenerator` and `McpHttpRequestCustomizer`
apply to both types. A `client-scope=CUSTOM` connection fails startup without the
matching scope bean; the scope must return a client the factory built, keyed per
connection. Tool resolution of modern connections is a **blocking** call (both client
types) — on a non-blocking thread (WebFlux event loop) it fails with an
`IllegalStateException`; start the `ChatClient` resolution on
`Schedulers.boundedElastic()` when needed.

The connect timeout of a modern connection has no property (SDK default 10s) — set it
with `McpClientCustomizer<HttpClientMcpTransport.Builder>` (the SDK modern transport);
a timeout set on the JDK `HttpClient` builder via `customizeClient(...)` /
`clientBuilder(...)` is replaced by the transport's value.

### Multiple Customizers

Multiple customizer beans can be registered; they are applied in `@Order` order (use
`@Order` to control precedence). For the modern client, annotated handler methods that
name a connection take precedence over handlers set by a client customizer for that
connection's tool calls.

## ToolContextToMcpMetaConverter

The `ToolContextToMcpMetaConverter` bean decides which `ToolContext` entries are sent to
the server in the `_meta` of a tool call; it applies to **both** protocols. For a modern
call the `progressToken` entry and entries whose key starts with
`io.modelcontextprotocol/` are left out (the client sets them itself). Define a
`ToolContextToMcpMetaConverter.noOp()` bean if the tool context holds data the server
must not see.