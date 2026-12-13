---
name: spring-ai-mcp
description: >-
  Build production-ready Spring AI MCP (Model Context Protocol) servers and
  clients with Boot Starters, annotations, security, and testing. Use this
  skill whenever the user asks about Spring AI MCP, building MCP servers or
  clients, MCP annotations (@McpTool, @McpResource, @McpPrompt, @McpComplete,
  @McpLogging, @McpSampling, @McpElicitation, @McpProgress, @McpProgressToken,
  @McpToolListChanged, @McpResourceListChanged, @McpPromptListChanged),
  MCP configuration, MCP migration, MCP security (OAuth 2.0,
  API keys), MCP testing, MCP customization (McpToolFilter, McpClientCustomizer,
  McpServerCustomizer, name prefix generators), the 2026-07-28 modern protocol,
  MCP architecture, or MCP native image support.
  Trigger on any mention of MCP in a Spring context, even if the user says
  "model context protocol", "MCP server", "MCP client",
  "MCP transport", "MCP Streamable-HTTP", "MCP STDIO", "MCP SSE", "MCP modern
  protocol", "tool filtering", "MCP native image", or connecting an AI model
  to external tools.
metadata:
  author: "Iván Rodríguez Murillo <wantez@gmail.com>"
  version: 2.1.0
---

# Spring AI MCP

Build production-ready Spring AI MCP applications — servers that expose tools,
resources, and prompts to AI models, and clients that consume MCP servers.

> **Verified against** `spring-projects/spring-ai` `v2.1.0` (released 2026-11-20), which
> pins the MCP Java SDK `modelcontextprotocol/java-sdk` at **`2.2.0`** via
> `<mcp.sdk.version>` in the root POM. Spring AI 2.1.0 builds against Spring Boot
> **4.2.0**. Identifier names and packages were checked against that tag; re-verify
> against the tag you actually build against, since the annotation and transport
> surface has moved between milestones.

## Instructions

1. Decide the role first — exposing tools as an MCP **server** or **consuming** an MCP server — and pick the starter and config prefixes in "Quick Reference: Choose Your Starter"; consult "Architecture Overview" if the transport choice is unclear.
2. If the project is on Spring AI 2.0 or migrating to it, read "Spring AI 2.0 Migration" first — annotations and starter names changed from 1.x.
3. For server code, follow "Server: Annotated Tool Example", then "Server: Resource, Prompt, and Completion"; for client integration, use "Client: Connecting to an MCP Server".
4. Apply "Security" (OAuth 2.0, API keys) and "Testing MCP Applications" before shipping; consult "When to Read References" for the deeper reference files, and "GraalVM Native Image Support" for native builds.
5. Check "Pitfalls" and "When NOT to Use This Skill" — if the task isn't MCP-specific, this is the wrong skill.

## When to Use This Skill

| Scenario | What to Do |
|----------|-----------|
| Expose Java methods as MCP tools for AI models | Use `@McpTool` and `@McpToolParam` annotations on service methods |
| Build an MCP server with WebMVC or WebFlux | Pick the matching Boot Starter (webmvc or webflux) and set protocol |
| Connect a Spring app to an external MCP server | Use `spring-ai-starter-mcp-client` and configure connections |
| Integrate MCP tools with ChatClient for LLM calls | Auto-register `ToolCallbackProvider` beans and pass to `.tools()` |
| Secure MCP endpoints with OAuth 2.0 or API keys | Add `mcp-server-security` from `org.springaicommunity` and configure |
| Test MCP servers/clients in isolation | Plain JUnit 5 plus the published `mcp-test` module (`TestUtil`, `AbstractMcpSyncServerTests`) |
| Run in GraalVM native image | No manual config needed — `McpHints` auto-registers reflection |
| Migrate from MCP SDK 0.18.x to Spring AI 2.0 | Update group IDs, package imports, and SDK version (see Migration) |
| Filter tools per connection or customize behavior | Implement `McpToolFilter`, customizers, or name prefix generators |
| Serve or consume the stateless 2026-07-28 protocol | `protocol=MODERN` on the server, `protocol: MODERN` on a client connection (see "Modern Protocol") |

## When NOT to Use This Skill

| Situation | Better Alternative |
|-----------|-------------------|
| Building a non-Spring MCP client | Use the raw MCP Java SDK (`io.modelcontextprotocol.sdk`) directly |
| Need TypeScript/Python MCP server | Use the official MCP SDK for those languages |
| Building a gRPC service instead of MCP | Use Spring Boot gRPC starter — MCP is for AI tool exposure, not general RPC |
| Simple REST API with no AI integration | Use standard Spring Boot REST controllers — MCP adds unnecessary overhead |
| Real-time WebSocket-only communication | Use Spring WebSocket or Spring AI's streaming — MCP is request/response oriented |
| Using a different AI framework (LangChain4j, LlamaIndex) | Use that framework's native MCP integration or bridge layer |

## Architecture Overview

The protocol machinery lives in the **MCP Java SDK**
(`io.modelcontextprotocol.sdk`, packages `io.modelcontextprotocol.*`), which
Spring AI's `org.springframework.ai.mcp.*` modules build on top of. The SDK
follows a **three-layer architecture** — full diagram, class tables, and transport
hierarchy in `references/mcp-architecture.md`:

- **Client/Server layer** — `McpClient` / `McpServer`: protocol operations
  (initialize, listTools, callTool, …), in sync and async variants.
- **Session layer** — `McpSession` / `McpClientSession` / `McpServerSession`:
  communication patterns, request/response correlation, state.
- **Transport layer** — `McpTransport`: JSON-RPC serialization over STDIO, SSE,
  Streamable-HTTP, or Stateless.

All three layers are `io.modelcontextprotocol.*` types defined in
`io.modelcontextprotocol.spec` — **nothing was relocated** into
`org.springframework.ai`, so keep those imports. Spring AI contributes annotation
scanning, Boot auto-configuration, and transport adapters (annotations in
`org.springframework.ai.mcp.annotation`, customizers in
`org.springframework.ai.mcp.customizer`). Clients and servers negotiate the highest
mutually supported `ProtocolVersions` constant (`MCP_2024_11_05`, `MCP_2025_03_26`,
`MCP_2025_06_18`, `MCP_2025_11_25`) during initialization.

## Quick Reference: Choose Your Starter

Full starter/protocol tables, common properties, and capability flags live in
`references/mcp-boot-starters.md` and `references/configuration.md`. The routing
essentials:

**Server** — three starters, switched by one `protocol` property:

| Starter | Transport | Property |
|---------|-----------|----------|
| `spring-ai-starter-mcp-server` | STDIO (in-process) | `spring.ai.mcp.server.stdio=true` |
| `spring-ai-starter-mcp-server-webmvc` | SSE / Streamable-HTTP / Stateless / Modern | `spring.ai.mcp.server.protocol=SSE\|STREAMABLE\|STATELESS\|MODERN` |
| `spring-ai-starter-mcp-server-webflux` | SSE / Streamable-HTTP / Stateless / Modern | `spring.ai.mcp.server.protocol=SSE\|STREAMABLE\|STATELESS\|MODERN` |

Modern (2026-07-28) is `protocol=MODERN` (STDIO adds it alongside `stdio=true`). Each
protocol value switches on exactly one autoconfiguration: SSE/STREAMABLE (unset behaves
as the SSE switch) → `McpServerAutoConfiguration`, STATELESS →
`McpServerStatelessAutoConfiguration`, MODERN → `McpServerModernAutoConfiguration`.

**Client** — `spring-ai-starter-mcp-client` (STDIO + JDK `HttpClient` SSE /
Streamable-HTTP / Stateless Streamable-HTTP) or
`spring-ai-starter-mcp-client-webflux` (WebFlux equivalents); `type` is SYNC or ASYNC.
A Streamable-HTTP connection of either starter speaks the modern protocol with
`protocol: MODERN`.

## Modern Protocol (2.1.0)

Spring AI 2.1.0 adds the stateless **2026-07-28 MCP revision** ("modern"), selected by
`spring.ai.mcp.server.protocol=MODERN` on the server and `protocol: MODERN` on a client
Streamable-HTTP connection. It has **no initialize handshake and no session** — every
request carries version and capabilities in `_meta`, the client discovers via
`server/discover`, requests are POST-only, server-initiated input is a multi round-trip
request (`InputRequiredResult`), and list changes arrive on a `subscriptions/listen`
stream. The same `@McpTool`/`@McpResource`/`@McpPrompt`/`@McpComplete` beans and
`ToolCallback`s are served unchanged; modern-only handlers declare
`McpModernRequestContext` plus the SDK `McpSyncNotifier`/`McpAsyncNotifier`, and modern
types live in `io.modelcontextprotocol.modern.*` (SDK 2.2.0+). The full surface — new
annotation attributes (`icons`, `requiredCapabilities`, `ttlMs`, `cacheScope`, `size`,
`title`, `header`, `@McpIcon`, `McpClientCapability`), the modern server
parameter/return table, and client `client-scope`/`listen` — is in
`references/mcp-annotations.md`.

Two gotchas before reading the references:

- The four specialized server customizers (`McpSync/AsyncServerCustomizer`,
  `McpStateless{Sync,Async}ServerCustomizer`) are **`@Deprecated(since="2.1.0",
  forRemoval=true)`** — implement the generic `McpServerCustomizer<B>` whose type
  argument must match exactly (`references/mcp-customization.md`).
- `@McpSampling`/`@McpLogging` are **not** called for modern connections, while
  `@McpElicitation`/`@McpProgress`/list-changed methods serve them (list-changed only
  with `listen=true`).

## Server: Annotated Tool Example

```java
@Service
public class WeatherService {

    @McpTool(name = "get-weather", description = "Get current weather for a location")
    public String getWeather(
            @McpToolParam(description = "City name") String city,
            @McpToolParam(description = "Unit: celsius or fahrenheit", required = false) String unit) {
        // @McpToolParam has no default value — handle a null/absent unit here
        String effectiveUnit = unit != null ? unit : "celsius";
        return String.format("Weather in %s: 22°%s", city, effectiveUnit);
    }
}
```

`@McpToolParam` declares only `required` (defaulting to `true`) and `description`; it
has **no** `defaultValue` and **no** `name` attribute, so a parameter default has to be
applied inside the method body. Reserve `@McpArg` (which carries `name`, and whose
`required` defaults to `false`) for `@McpPrompt` parameters — see
`references/mcp-annotations.md`.

Register via `ToolCallbackProvider`:

```java
@Bean
public ToolCallbackProvider weatherTools(WeatherService weatherService) {
    return MethodToolCallbackProvider.builder()
        .toolObjects(weatherService)
        .build();
}
```

### Tool Filtering

Filter discovered tools per connection by implementing `McpToolFilter` (a
`BiPredicate<McpConnectionInfo, McpSchema.Tool>`); modern connections use the separate
`McpModernToolFilter`. Full examples for filtering, customizers, and name prefix
generation are in `references/mcp-customization.md`.

## Server: Resource, Prompt, and Completion

Beyond tools, three annotations expose the other MCP primitives (full examples in
`references/mcp-annotations.md`):

- **`@McpResource(uri = "config://{key}", …)`** — URI-template resource; the `{key}`
  placeholder binds to the method parameter.
- **`@McpPrompt(name = "greeting", …)`** — prompt template; parameters use `@McpArg`,
  returning a `GetPromptResult`.
- **`@McpComplete(prompt = "city-search")`** — autocompletion for a prompt argument or
  resource URI template; returns candidate strings.

## Client: Connecting to an MCP Server

### Configuration (application.yml)

```yaml
spring:
  ai:
    mcp:
      client:
        streamable-http:
          connections:
            weather-server:
              url: http://localhost:8080
```

### Using MCP tools with ChatClient

```java
@Bean
public CommandLineRunner demo(ChatClient chatClient, ToolCallbackProvider mcpTools) {
    return args -> {
        String response = chatClient
            .prompt("What's the weather in Paris?")
            .tools(mcpTools)
            .call()
            .content();
        System.out.println(response);
    };
}
```

### Client Customization and Annotations

Customize a connection with `McpClientCustomizer<B>`
(`org.springframework.ai.mcp.customizer`): for **legacy** connections `B` is
`McpClient.SyncSpec` / `AsyncSpec`; for **modern** connections (`protocol: MODERN`) it
is `McpClient.SyncBuilder` / `AsyncBuilder` of
`io.modelcontextprotocol.modern.client.McpClient`. Handle server-initiated requests with
the client annotations `@McpLogging`, `@McpSampling`, `@McpElicitation`, `@McpProgress`,
and the `@Mcp*ListChanged` family. Worked examples for both are in
`references/mcp-customization.md` and `references/mcp-annotations.md`.

## Security

> **⚠️ Security is Work In Progress.** Server and client security artifacts live in the
> separate `org.springaicommunity` Maven group, not in the core Spring AI distribution.

- **Server OAuth 2.0 (WebMVC only):** add `mcp-server-security` and register
  `McpServerOAuth2Configurer.mcpServerOAuth2()` on a `SecurityFilterChain` with an
  `authorizationServer(issuerUrl)`. SSE is not supported — use Streamable-HTTP or
  Stateless; WebFlux servers and opaque tokens are not supported.
- **Client OAuth 2.0:** add `mcp-client-security` (`McpSyncClient` only) and supply an
  `AuthenticationMcpTransportContextProvider` via a `McpClientCustomizer`'s
  `transportContextProvider`.

Full patterns — API-key auth, tool-level (`@PreAuthorize`) security, authorization
flows, and transport origin validation — are in `references/security-and-testing.md`.

## Testing MCP Applications

There is no MCP test-slice annotation upstream — no `@McpServerTest` or
`@McpClientTest`. A server is published as an ordinary `@Bean`, so a plain JUnit 5
`@SpringBootTest` reaches it, and `io.modelcontextprotocol.sdk:mcp-test` ships base
classes that drive start, stop, and assertions when you do not want the whole
application context.

`references/security-and-testing.md` holds the worked server-security and
unit/integration test recipes, including the `mcp-test` base classes.

## GraalVM Native Image Support

Spring AI MCP includes AOT native image support via `McpHints`, a GraalVM runtime
hints registrar that registers all nested classes of `McpSchema` for reflection.
No manual configuration is needed — the hints are auto-registered when the MCP
starter is on the classpath.

See `references/mcp-aot-native.md` for details on native image considerations,
known limitations, and build configuration.

## Spring AI 2.0 Migration

Migrating from `io.modelcontextprotocol.sdk` to `org.springframework.ai`? See
`references/migration.md` for full dependency changes, package relocations, and
a step-by-step migration checklist.

## Examples

**"Expose our billing service as an MCP server."** "Quick Reference: Choose Your Starter" -> server starter and transport (Streamable-HTTP vs SSE vs stdio); "Server: Annotated Tool Example" -> `@McpTool` wiring, then the Resource/Prompt/Completion section for non-tool primitives.

**A Spring AI client that calls two external MCP servers.** "Client: Connecting to an MCP Server" -> per-server client assignments and timeouts; "Security" before exposing anything to third parties.

**"MCP tests fail in CI, and we build a native image."** "Testing MCP Applications" + "GraalVM Native Image Support"; on Spring AI 2.0, start in "Spring AI 2.0 Migration" - the annotations and starter names changed.

## Pitfalls

| Pitfall | How to Avoid |
|---------|-------------|
| **Protocol types "not found" after upgrade** | They were never relocated — `McpClient`, `McpServer`, `McpSchema` and the transports stay in `io.modelcontextprotocol.*`. A missing type usually means the SDK is absent from the classpath or `mcp-test` was not added for the test scope |
| **Security features missing at runtime** | Add `mcp-server-security` or `mcp-client-security` from `org.springaicommunity` — they're not in core Spring AI |
| **OAuth 2.0 fails with SSE transport** | SSE is not supported for OAuth — use Streamable-HTTP or Stateless transport instead |
| **Tool not appearing in MCP server** | Verify `@McpTool` is on a Spring-managed bean and the bean is included in `ToolCallbackProvider` |
| **Async methods filtered out on sync server** | Sync servers only accept non-reactive methods; use `McpAsyncRequestContext` for async servers |
| **Native image reflection errors** | Ensure `spring-ai-mcp` starter is on the classpath — `McpHints` auto-registers nested `McpSchema` classes |
| **Multiple customizers conflict** | Use `@Order` to control precedence; later customizers can override earlier ones |
| **Tool name collisions across servers** | Implement `McpToolNamePrefixGenerator` to prefix tool names with server name |
| **STDIO server hangs on startup** | Verify the command path is correct and the server process starts within the request timeout |
| **Client timeout on long-running tools** | Increase `spring.ai.mcp.server.request-timeout` or `spring.ai.mcp.client.request-timeout` |
| **Modern connection fails to start** | A `McpToolFilter` bean plus any modern connection requires a `McpModernToolFilter` bean too (`acceptAll()` to expose everything); several filter/generator beans of one type need `@Primary` |
| **`resumable` / `protocol-version` / `stateless` YAML keys do nothing** | Streamable-HTTP connection parameters are only `url`, `endpoint`, `protocol`, `client-scope`, `listen` — configure transport behavior in code, not under those keys |
| **Deprecated server customizers ignored or flagged** | `McpSync/AsyncServerCustomizer` and `McpStateless{Sync,Async}ServerCustomizer` are `@Deprecated(forRemoval)` since 2.1.0 — implement `McpServerCustomizer<B>` with the exact builder type |
| **Modern server skips your handler** | Methods declaring `McpSyncRequestContext`/`McpAsyncRequestContext` or a server exchange are skipped on `protocol=MODERN` (no session) — declare `McpModernRequestContext` and an SDK notifier instead |

## When to Read References

- **Configuration properties, transport setup, special params** → `references/configuration.md`
- **MCP Boot Starters & protocol selection** → `references/mcp-boot-starters.md`
- **MCP Annotations reference** → `references/mcp-annotations.md`
- **Security patterns (OAuth 2.0, API keys)** → `references/security-and-testing.md`
- **Testing patterns (MockMVC, Testcontainers, mocking)** → `references/security-and-testing.md`
- **Customization (filters, customizers, name prefixes)** → `references/mcp-customization.md`
- **Architecture (SDK layers, transports, protocol versions)** → `references/mcp-architecture.md`
- **GraalVM native image support** → `references/mcp-aot-native.md`
- **Spring AI 2.0 migration guide** → `references/migration.md`