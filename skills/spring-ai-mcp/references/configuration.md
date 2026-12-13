# MCP Configuration Properties Reference

Verified against Spring AI `v2.1.0` (source: `McpServerProperties`,
`McpServerModernProperties`, `McpClientCommonProperties`, `McpClientModernProperties`,
`McpStreamableHttpClientProperties` in the autoconfigure modules).

## Server Common Properties (`spring.ai.mcp.server`)

| Property | Description | Default |
|----------|-----------|---------|
| `enabled` | Enable/disable MCP server auto-configuration | `true` |
| `name` | Server name | `mcp-server` |
| `version` | Server version | `1.0.0` |
| `instructions` | Instructions for clients | `null` |
| `type` | Programming model: `SYNC` or `ASYNC` | `SYNC` |
| `protocol` | Transport/protocol: `SSE`, `STREAMABLE`, `STATELESS` or `MODERN` | `STREAMABLE` (field default; an unset property also switches on `McpServerAutoConfiguration` via its SSE condition) |
| `stdio` | Enable STDIO transport | `false` |
| `request-timeout` | Response timeout | `20s` |
| `expose-mcp-client-tools` | Re-expose the tools of the application's MCP clients | `false` |
| `tool-callback-converter` | Expose `ToolCallback` beans as MCP tools (does not affect `@McpTool` etc., which the annotation scanner controls) | `true` |
| `tool-response-mime-type` | Map of tool name → response MIME type | `{}` |
| `annotation-scanner.enabled` | Scan `@McpTool`/`@McpResource`/`@McpPrompt`/`@McpComplete` methods | `true` |
| `tool-change-notification` | Tool change notifications | `true` |
| `resource-change-notification` | Resource change notifications | `true` |
| `prompt-change-notification` | Prompt change notifications | `true` |

### Server Capabilities

`Capabilities` has exactly four booleans, all defaulting to `true`:

| Capability | Property | Default |
|------------|----------|---------|
| Tools | `spring.ai.mcp.server.capabilities.tool` | `true` |
| Resources | `spring.ai.mcp.server.capabilities.resource` | `true` |
| Prompts | `spring.ai.mcp.server.capabilities.prompt` | `true` |
| Completions | `spring.ai.mcp.server.capabilities.completion` | `true` |

There is **no** `capabilities.roots` and **no** `capabilities.experimental` property —
do not write them.

### Protocol values and mutual exclusion

| `protocol` | Auto-configuration | Notes |
|------------|--------------------|-------|
| `SSE` (or unset) | `McpServerAutoConfiguration` | Legacy HTTP+SSE (2024-11-05 revision) |
| `STREAMABLE` | `McpServerAutoConfiguration` | Streamable HTTP |
| `STATELESS` | `McpServerStatelessAutoConfiguration` | Stateless Streamable-HTTP |
| `MODERN` | `McpServerModernAutoConfiguration` | 2026-07-28 revision (new in 2.1.0), WebMVC/WebFlux/STDIO |

The three autoconfigurations are gated on mutually exclusive conditions, so exactly one
server configuration applies per `protocol` value.

## Modern Server Properties (`spring.ai.mcp.server.modern`, new in 2.1.0)

`mcp-endpoint`, `keep-alive-interval` and `max-request-size` apply to the WebMVC and
WebFlux transports only, not to STDIO.

| Property | Description | Default |
|----------|-----------|---------|
| `mcp-endpoint` | HTTP endpoint (POST only) | `/mcp` |
| `supported-versions` | Protocol versions accepted in `_meta` and advertised by `server/discover` | SDK `McpSchema.LATEST_PROTOCOL_VERSION` (the 2026-07-28 revision) |
| `discover-ttl` | How long clients may cache the `server/discover` result; zero disables caching | `0` |
| `discover-cache-scope` | Who may reuse a cached discover result: `PRIVATE` or `PUBLIC` | `PRIVATE` |
| `list-ttl` | How long clients may cache list results | `0` |
| `list-cache-scope` | Who may reuse cached list results | `PRIVATE` |
| `page-size` | Maximum entries per list page of the in-memory repositories; unset returns everything on one page | unset |
| `keep-alive-interval` | Interval between keep-alive comments on streaming responses; zero disables | `30s` |
| `max-request-size` | Maximum accepted request body size | `16MB` |
| `request-state-secret` | Secret sealing the multi round-trip `requestState` (at least 32 bytes); set the same value on every instance behind a load balancer, otherwise a random per-instance key is used | unset |
| `request-state-ttl` | How long a sealed `requestState` stays valid | SDK default (`10m`) |
| `subscriptions` | Whether `subscriptions/listen` is served | `true` |
| `resource-subscribe` | Whether per-resource subscriptions are advertised | `false` |

## SSE / Streamable-HTTP Server Properties

| Property | Description | Default |
|----------|-----------|---------|
| `spring.ai.mcp.server.sse-endpoint` | SSE endpoint path | `/sse` |
| `spring.ai.mcp.server.sse-message-endpoint` | SSE message endpoint | `/mcp/message` |
| `spring.ai.mcp.server.keep-alive-interval` | Keep-alive interval | `null` (disabled) |
| `spring.ai.mcp.server.streamable-http.mcp-endpoint` | MCP endpoint | `/mcp` |
| `spring.ai.mcp.server.streamable-http.keep-alive-interval` | Keep-alive interval | `null` |

## Client Common Properties (`spring.ai.mcp.client`)

| Property | Description | Default |
|----------|-----------|---------|
| `enabled` | Enable/disable MCP client auto-configuration | `true` |
| `name` | Client name | `spring-ai-mcp-client` |
| `version` | Client version | `1.0.0` |
| `type` | `SYNC` or `ASYNC` | `SYNC` |
| `initialized` | Initialize connections at startup — **does not apply to modern connections** (a modern client is created without contacting the server) | `true` |
| `request-timeout` | Timeout of one exchange with the server (legacy and modern) | `20s` |
| `root-change-notification` | Notify on root changes | `true` |
| `toolcallback.enabled` | Auto-register MCP tools as Spring AI `ToolCallback`s | `true` |

## Client Modern Properties (`spring.ai.mcp.client.modern`, new in 2.1.0)

| Property | Description | Default |
|----------|-----------|---------|
| `call-timeout` | Timeout of a whole modern call, including every exchange and every wait for input | unset |
| `unreachable-cool-down` | How long an unreachable server is left alone before its tools are requested again (also the longest pause before a listen stream is reopened) | `30s` |

## Streamable-HTTP Client Connection Parameters

`spring.ai.mcp.client.streamable-http.connections.[name]` accepts **exactly** these keys
(`McpStreamableHttpClientProperties.ConnectionParameters`):

| Key | Description | Default |
|-----|-----------|---------|
| `url` | Base URL of the server | — (required) |
| `endpoint` | Endpoint appended to `url` | `/mcp` |
| `protocol` | `LEGACY` (default; revisions up to 2025-11-25) or `MODERN` (2026-07-28) | `LEGACY` |
| `client-scope` | Modern connections only: `PER_REQUEST`, `SHARED` or `CUSTOM` | `PER_REQUEST` |
| `listen` | Modern connections only: keep a `subscriptions/listen` stream open so kept tool listings drop on server-reported changes | `false` |

> **Do not write `resumable`, `protocol-version` or `stateless` under a connection** —
> those keys do not exist (they never did in the 2.0.x line either). Configure transport
> behavior (resumable streams, supported protocol versions) programmatically on the
> transport builder; see `mcp-architecture.md`.

Endpoint joining for modern connections: `endpoint` is appended to `url` and a path in
`url` is kept (`http://host/api` + `/mcp` → `http://host/api/mcp`). The legacy JDK
`HttpClient` transport instead resolves the endpoint against the `url`, so there the whole
address works as `url` — a `protocol=MODERN` connection that keeps a path-suffixed `url`
would double it (`https://host/mcp/mcp`) and logs a startup warning.

## Transport Configuration Examples

### STDIO Client (legacy connections only)

```yaml
spring:
  ai:
    mcp:
      client:
        stdio:
          connections:
            my-server:
              command: /path/to/server
              args:
                - --port=8080
              env:
                API_KEY: your-api-key
```

The `spring.ai.mcp.client.stdio` properties create **legacy** clients only; reach a
modern server over STDIO with a `List<NamedModernClientMcpTransport>` bean (see
`mcp-customization.md`).

### SSE Client

```yaml
spring:
  ai:
    mcp:
      client:
        sse:
          connections:
            my-server:
              url: http://localhost:8080
              sse-endpoint: /sse
```

### Streamable-HTTP Client (legacy)

```yaml
spring:
  ai:
    mcp:
      client:
        streamable-http:
          connections:
            my-server:
              url: http://localhost:8080
              endpoint: /mcp
```

### Streamable-HTTP Client (modern connection, new in 2.1.0)

```yaml
spring:
  ai:
    mcp:
      client:
        streamable-http:
          connections:
            billing:
              url: http://localhost:8081          # stays legacy
            tickets:
              url: http://localhost:8080
              protocol: MODERN
              client-scope: CUSTOM                 # PER_REQUEST | SHARED | CUSTOM
              listen: true
```

Legacy and modern connections can be used in the same application; the auto-configured
`SyncMcpToolCallbackProvider` (or `AsyncMcpToolCallbackProvider` with `type=ASYNC`)
returns the tools of both.