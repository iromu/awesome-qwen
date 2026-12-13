# MCP Boot Starters Reference

Verified against Spring AI `v2.1.0` (starter POMs + `mcp-overview.adoc` at tag `v2.1.0`).

## Server Starters

### STDIO

| Property | Value |
|----------|-------|
| Dependency | `spring-ai-starter-mcp-server` |
| Property | `spring.ai.mcp.server.stdio=true` |
| Modern STDIO | same starter + `spring.ai.mcp.server.protocol=MODERN` (new in 2.1.0) |

### WebMVC

| Transport | Protocol Property |
|-----------|-------------------|
| SSE | `spring.ai.mcp.server.protocol=SSE` |
| Streamable-HTTP | `spring.ai.mcp.server.protocol=STREAMABLE` |
| Stateless | `spring.ai.mcp.server.protocol=STATELESS` |
| Modern (2026-07-28) | `spring.ai.mcp.server.protocol=MODERN` (new in 2.1.0) |

### WebFlux

| Transport | Protocol Property |
|-----------|-------------------|
| SSE | `spring.ai.mcp.server.protocol=SSE` |
| Streamable-HTTP | `spring.ai.mcp.server.protocol=STREAMABLE` |
| Stateless | `spring.ai.mcp.server.protocol=STATELESS` |
| Modern (2026-07-28) | `spring.ai.mcp.server.protocol=MODERN` (new in 2.1.0) |

Each `protocol` value switches on exactly one server autoconfiguration
(`McpServerAutoConfiguration` for SSE/STREAMABLE, `McpServerStatelessAutoConfiguration`
for STATELESS, `McpServerModernAutoConfiguration` for MODERN).

## Client Starters

| Type | Starter | Transport |
|------|---------|-----------|
| Sync or Async (`spring.ai.mcp.client.type`) | `spring-ai-starter-mcp-client` | STDIO; JDK HttpClient SSE / Streamable-HTTP / Stateless Streamable-HTTP (autoconfigure module `spring-ai-autoconfigure-mcp-client-httpclient`) |
| Sync or Async (`spring.ai.mcp.client.type`) | `spring-ai-starter-mcp-client-webflux` | WebFlux SSE / Streamable-HTTP / Stateless Streamable-HTTP (WebClient Streamable-HTTP; autoconfigure module `spring-ai-autoconfigure-mcp-client-webflux`) |

Both starters pull `spring-ai-mcp` + `spring-ai-mcp-annotations`. A Streamable-HTTP
connection with `protocol: MODERN` uses the SDK's JDK `HttpClient` transport **with both
starters**; modern connections work with `type=SYNC` and `type=ASYNC`.

## Common Configuration Properties

| Property | Description | Default |
|----------|-----------|---------|
| `spring.ai.mcp.server.name` | Server name | `mcp-server` |
| `spring.ai.mcp.server.version` | Server version | `1.0.0` |
| `spring.ai.mcp.server.instructions` | Instructions for clients | `null` |
| `spring.ai.mcp.server.type` | SYNC or ASYNC | `SYNC` |
| `spring.ai.mcp.server.protocol` | SSE / STREAMABLE / STATELESS / MODERN | `STREAMABLE` |
| `spring.ai.mcp.server.request-timeout` | Response timeout | `20s` |
| `spring.ai.mcp.client.type` | SYNC or ASYNC | `SYNC` |
| `spring.ai.mcp.client.request-timeout` | Request timeout (one exchange) | `20s` |

Full property tables (including the new `spring.ai.mcp.server.modern.*` and
`spring.ai.mcp.client.modern.*` groups) live in `configuration.md`.

## Server Capabilities

| Capability | Property | Default |
|------------|----------|---------|
| Tools | `spring.ai.mcp.server.capabilities.tool` | `true` |
| Resources | `spring.ai.mcp.server.capabilities.resource` | `true` |
| Prompts | `spring.ai.mcp.server.capabilities.prompt` | `true` |
| Completions | `spring.ai.mcp.server.capabilities.completion` | `true` |

No `roots` or `experimental` capability properties exist — do not write them.

## Client Transport Configuration

### STDIO

```yaml
spring:
  ai:
    mcp:
      client:
        stdio:
          connections:
            server1:
              command: /path/to/server
              args:
                - --port=8080
              env:
                API_KEY: your-key
```

### Streamable-HTTP (legacy)

```yaml
spring:
  ai:
    mcp:
      client:
        streamable-http:
          connections:
            server1:
              url: http://localhost:8080
              endpoint: /mcp
```

### Streamable-HTTP (modern connection — new in 2.1.0)

```yaml
spring:
  ai:
    mcp:
      client:
        streamable-http:
          connections:
            server1:
              url: http://localhost:8080
              protocol: MODERN
              client-scope: PER_REQUEST   # or SHARED / CUSTOM
              listen: true
```

Connection parameters are exactly `url`, `endpoint`, `protocol`, `client-scope`,
`listen` — `resumable`, `protocol-version` and `stateless` are **not** properties.

### SSE

```yaml
spring:
  ai:
    mcp:
      client:
        sse:
          connections:
            server1:
              url: http://localhost:8080
              sse-endpoint: /sse
```

## Client Customization

For **legacy** connections implement `McpClientCustomizer<McpClient.SyncSpec>` or
`McpClientCustomizer<McpClient.AsyncSpec>`:

```java
@Component
public class CustomMcpClientCustomizer implements McpClientCustomizer<McpClient.SyncSpec> {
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

For **modern** connections (`protocol: MODERN`) the builder type is
`McpClient.SyncBuilder` / `McpClient.AsyncBuilder` of
`io.modelcontextprotocol.modern.client.McpClient` — the customizer sets the
`transportContextProvider` that supplies the caller of each request. Details and the
full bean table (client scopes, tool-call customizers, change listeners) are in
`mcp-customization.md`.

## Tool Filtering

Legacy connections: implement `McpToolFilter`:

```java
@Component
public class CustomMcpToolFilter implements McpToolFilter {
    @Override
    public boolean test(McpConnectionInfo connectionInfo, McpSchema.Tool tool) {
        // Filter logic
        return true; // or false to exclude
    }
}
```

Modern connections use the separate `McpModernToolFilter` (and
`McpModernToolNamePrefixGenerator`) types. **If a `McpToolFilter` bean exists and the
application has a modern connection, a `McpModernToolFilter` bean is required or startup
fails** (`McpModernToolFilter.acceptAll()` exposes everything). Only one bean of each
type unless one is `@Primary`.

## Tool Name Prefix Generator

Implement `McpToolNamePrefixGenerator` (legacy). Without a custom bean the starter uses
`DefaultMcpToolNamePrefixGenerator`, which keeps tool names unique across connections.
Modern connections name tools `<connection>_<tool>` by default and take a
`McpModernToolNamePrefixGenerator` bean instead.

## Server Customization

Since **2.1.0** the single server-side interface is `McpServerCustomizer<B>`
(`org.springframework.ai.mcp.customizer`, a `@FunctionalInterface` with
`void customize(B builder)`). The specialized interfaces
`McpSyncServerCustomizer`, `McpAsyncServerCustomizer`,
`McpStatelessSyncServerCustomizer` and `McpStatelessAsyncServerCustomizer` are
**`@Deprecated(since="2.1.0", forRemoval=true)`** — they now just extend
`McpServerCustomizer` with the matching specification type, so existing beans keep
working but new code should use the generic interface:

```java
@Bean
McpServerCustomizer<McpServer.SyncSpecification<?>> syncCustomizer() {
    return builder -> builder
        .requestTimeout(Duration.ofSeconds(30))
        .instructions("Custom server instructions for clients");
}

// Stateless server (protocol=STATELESS):
@Bean
McpServerCustomizer<McpServer.StatelessSyncSpecification> statelessCustomizer() {
    return builder -> builder.requestTimeout(Duration.ofSeconds(30));
}
```

The type argument must match **exactly** (e.g. `SyncSpecification<?>`, not a subtype),
otherwise the customizer is not applied. All matching customizer beans are applied,
ordered by `@Order`/`Ordered`. The full table — including transport builders
(`WebMvcStreamableServerTransportProvider.Builder`, `WebMvcModernServerTransport.Builder`,
`WebFluxMcpTransport.Builder`, …) and the modern `McpServer.Builder` — is in
`mcp-customization.md`.

## Event Listening

Listen for `McpToolsChangedEvent` (legacy connections only — it does not fire for, and
its `invalidateCache()` does not drop the listings of, modern connections):

```java
@Component
public class ToolChangeHandler {
    @EventListener
    public void onToolsChanged(McpToolsChangedEvent event) {
        System.out.println("Tools changed on " + event.getConnectionName());
    }
}
```

Modern connections report changes on their `subscriptions/listen` stream (`listen=true`)
via `SyncModernMcpChangeListener` / `AsyncModernMcpChangeListener` beans or the
`@McpToolListChanged` family of annotations.