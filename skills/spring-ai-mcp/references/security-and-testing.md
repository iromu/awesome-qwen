# MCP Security and Testing

## Origin Validation and Endpoint Authentication (transport level)

The MCP specification requires servers to validate the `Origin` header of incoming
requests to prevent DNS rebinding attacks, in which a malicious web page uses the
browser to send requests to an MCP server on localhost or on a private network. The
Spring AI MCP HTTP transports do not protect you by default on the legacy path:

- **Legacy transports (SSE, Streamable-HTTP, Stateless)** do not validate `Origin`
  by default. With the default configuration the MCP endpoint accepts all requests —
  any network-accessible client can enumerate and invoke your registered tools,
  resources and prompts without credentials. Treat the registration of a tool,
  resource or prompt as a decision to expose it, and secure the endpoint even if it
  only listens on localhost. Options: put a security layer or reverse proxy that
  validates `Origin` in front (such as MCP Security, which allows only local origins
  by default), or define your own transport bean configured with a
  `DefaultServerTransportSecurityValidator` through the builder's
  `securityValidator(...)` method — that replaces the auto-configured transport.
- **Modern transports (`protocol=MODERN`, new in 2.1.0)** validate the headers of
  every request by default with the SDK's `DefaultServerTransportSecurityValidator`,
  which allows **no** origin — so it answers `403` to every request carrying an
  `Origin` header, for example a request from a browser page. A
  `ServerHttpHeaderValidator` bean replaces it: a
  `DefaultServerTransportSecurityValidator` built with the allowed origins and
  hosts, or `ServerHttpHeaderValidator.NOOP` to turn the check off.

The transports are authentication-agnostic: the OAuth 2.0 layers below (or any
Spring Security filter chain) are what actually authenticate callers.

## MCP Server Security (OAuth 2.0)

> **⚠️ Work In Progress.** MCP security features are marked as WIP. The security
> artifacts live in the separate `org.springaicommunity` Maven group, not in the
> core Spring AI distribution.

WebMVC servers only. Requires `mcp-server-security` from `org.springaicommunity`.

**Limitations:**
- SSE transport not supported — use Streamable HTTP or Stateless
- WebFlux servers not supported
- Opaque tokens not supported — use JWT

### Basic OAuth 2.0 Setup

```java
@Configuration
@EnableWebSecurity
class McpServerSecurity {

    @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}")
    private String issuerUrl;

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(a -> a.anyRequest().authenticated())
            .with(McpServerOAuth2Configurer.mcpServerOAuth2(), m -> {
                m.authorizationServer(issuerUrl);
                m.validateAudienceClaim(true);
            })
            .build();
    }
}
```

### Securing Tool Calls Only

Allow unauthenticated access to the MCP endpoint but require authentication for
tool execution:

```java
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
class McpServerSecurity {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(a -> {
                a.requestMatcher("/mcp").permitAll();
                a.anyRequest().authenticated();
            })
            .with(McpResourceServerConfigurer.mcpServerOAuth2(), m -> m.authorizationServer(issuerUrl))
            .build();
    }
}
```

Then annotate tools:
```java
@Service
public class MyTools {
    @PreAuthorize("isAuthenticated()")
    @McpTool(name = "greeter", description = "A greeting tool")
    public String greet(@ToolParam(description = "Language") String language) {
        return "Hello, " + SecurityContextHolder.getContext().getAuthentication().getName() + "!";
    }
}
```

### API Key Authentication

```java
@Configuration
@EnableWebSecurity
class McpServerSecurity {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(a -> a.anyRequest().authenticated())
            .with(mcpServerApiKey(), apiKey -> {
                apiKey.apiKeyRepository(apiKeyRepository());
                apiKey.headerName("CUSTOM-API-KEY");
            })
            .build();
    }

    private ApiKeyEntityRepository<ApiKeyEntityImpl> apiKeyRepository() {
        var apiKey = ApiKeyEntityImpl.builder()
            .name("test")
            .id("api01")
            .secret("mycustomapikey")
            .build();
        return new InMemoryApiKeyEntityRepository<>(List.of(apiKey));
    }
}
```

Call with header: `X-API-key: api01.mycustomapikey`

## MCP Client Security (OAuth 2.0)

Supports `McpSyncClient` only. Requires `mcp-client-security` from `org.springaicommunity`.

**Limitations:**
- WebFlux servers not supported
- Auto-config initializes clients at app start (workaround needed for user-based auth)
- SSE transport with HttpClient and WebClient

### HttpClient-Based Client

```java
@Bean
McpClientCustomizer<McpClient.SyncSpec> syncClientCustomizer() {
    return (name, spec) -> spec.transportContextProvider(
        new AuthenticationMcpTransportContextProvider());
}

@Bean
McpSyncHttpClientRequestCustomizer requestCustomizer(OAuth2AuthorizedClientManager manager) {
    return new OAuth2AuthorizationCodeSyncHttpRequestCustomizer(manager, "authserver");
}
```

### WebClient-Based Client

```java
@Bean
WebClient.Builder mcpWebClientBuilder(OAuth2AuthorizedClientManager manager) {
    return WebClient.builder().filter(
        new McpOAuth2AuthorizationCodeExchangeFilterFunction(manager, "authserver"));
}
```

### Authorization Flows

- **Authorization Code** — User-level permissions, request in user context
- **Client Credentials** — Machine-to-machine, no human in loop
- **Hybrid** — Both flows combined

## MCP Testing Patterns

### Unit Testing Tools

Test annotated tool methods directly as Spring beans — no MCP server needed:

```java
@SpringBootTest
class WeatherServiceTest {

    @Autowired
    private WeatherService weatherService;

    @Test
    void getWeather_returnsExpectedFormat() {
        var result = weatherService.getWeather("Paris", "celsius");
        assertTrue(result.contains("Paris"));
        assertTrue(result.contains("°C"));
    }

    @Test
    void getWeather_withInvalidCity_returnsError() {
        var result = weatherService.getWeather("invalid", "celsius");
        assertTrue(result.contains("error") || result.contains("not found"));
    }
}
```

### Testing ToolCallbackProvider

```java
@SpringBootTest
class ToolCallbackProviderTest {

    @Autowired
    private ToolCallbackProvider toolProvider;

    @Test
    void toolProvider_exposesExpectedTools() {
        var tools = toolProvider.toolCallbacks();
        assertTrue(tools.size() > 0);
        var names = tools.stream().map(t -> t.getToolDefinition().name()).toList();
        assertTrue(names.contains("get-weather"));
    }
}
```

### Testing with MockMVC (WebMVC Server)

```java
@SpringBootTest
@AutoConfigureMockMvc
class McpServerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void mcpEndpoint_returnsOk() throws Exception {
        mockMvc.perform(get("/mcp"))
            .andExpect(status().isOk());
    }
}
```

### Testing Client Connections

```java
@SpringBootTest
class McpClientTest {

    @Autowired
    private ToolCallbackProvider mcpTools;

    @Autowired
    private ChatClient chatClient;

    @Test
    void chatClient_usesMcpTools() {
        var response = chatClient
            .prompt("What's the weather in Paris?")
            .tools(mcpTools)
            .call()
            .content();

        assertNotNull(response);
        assertFalse(response.isEmpty());
    }
}
```

### Testing Against an External MCP Server (STDIO)

Spawn the external server as a child process and drive it with the SDK's
`StdioClientTransport` — the pattern from the official 2.1.0 client docs. (There is
no `StdioMcpTransport` class, and a client customizer's
`transportContextProvider(...)` supplies a `McpTransportContext`, **not** a
transport — you cannot swap a client's transport from a customizer.):

```java
class ExternalMcpServerTest {

    @Test
    void client_connectsToExternalServerAndDiscoversTools() {
        ServerParameters stdioParams = ServerParameters.builder("npx")
            .args("-y", "@modelcontextprotocol/server-filesystem", "/tmp")
            .build();

        try (McpSyncClient client = McpClient
                .sync(new StdioClientTransport(stdioParams, McpJsonDefaults.getMapper()))
                .requestTimeout(Duration.ofSeconds(10))
                .build()) {

            client.initialize();                       // no arguments on SDK 2.2.0
            var tools = client.listTools();
            assertThat(tools.tools()).isNotEmpty();
        }
    }
}
```

Client info and capabilities go on the builder, not on `initialize`:
`McpClient.sync(transport).clientInfo(new McpSchema.Implementation("test-client", "1.0.0"))`.

### Testing Annotations

```java
@SpringBootTest
class AnnotationScannerTest {

    @Autowired
    private ApplicationContext context;

    @Test
    void annotatedBeans_detected() {
        var services = context.getBeansWithAnnotation(Service.class);
        assertTrue(services.values().stream()
            .anyMatch(s -> s.getClass().getDeclaredMethods().stream()
                .anyMatch(m -> m.isAnnotationPresent(McpTool.class))));
    }
}
```

### Testing Security

```java
@SpringBootTest
@AutoConfigureMockMvc
class SecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void unauthenticatedRequest_returns401() throws Exception {
        mockMvc.perform(post("/mcp"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void authenticatedRequest_returns200() throws Exception {
        mockMvc.perform(post("/mcp")
            .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk());
    }
}
```

### Testing with the `mcp-test` base classes

For an isolated server or client test, extend a base class from the published
`io.modelcontextprotocol.sdk:mcp-test` module and supply only the transport or
builder — the base drives startup, shutdown and the assertions:

```java
class MockTransportTest {

    @Test
    void testClientWithServerBackedTransport() {
        McpClientTransport transport = HttpClientStreamableHttpTransport
            .builder("http://localhost:" + TestUtil.findAvailablePort())
            .endpoint("/mcp")
            .build();

        try (McpSyncClient client = McpClient.sync(transport)
                .requestTimeout(Duration.ofSeconds(5))
                .build()) {

            client.initialize();
            var tools = client.listTools(null);
            assertThat(tools.tools()).hasSize(3);
        }
    }
}
```

`McpClient.sync(...)` returns a `SyncSpec` whose `build()` already yields an
`McpSyncClient`, so there is no trailing `.sync()` to chain, and `McpSyncClient` is
`AutoCloseable` so try-with-resources is the right shape.

Note that the `MockMcpClientTransport` / `MockMcpServerTransport` classes visible in
the SDK source live under `src/test` and are therefore **not** published to a
consumer's classpath — they are not a supported mocking seam. Reach for
`AbstractMcpSyncServerTests`, `AbstractMcpAsyncServerTests`,
`AbstractMcpSyncClientTests`, `AbstractMcpAsyncClientTests` or
`AbstractMcpClientServerIntegrationTests` instead (see `SKILL.md` for the package and
required-override table), and use `TestUtil.findAvailablePort()` for port binding.

### Integration testing without a test-slice annotation

There is no `@McpServerTest` or `@McpClientTest` in Spring AI — no MCP test-slice
annotation exists. The auto-configuration publishes the server and client as ordinary
beans, so a plain JUnit 5 `@SpringBootTest` is the integration harness:

```java
@SpringBootTest
class McpServerIntegrationTest {

    @Autowired
    private McpSyncServer mcpServer;          // @Bean from McpServerAutoConfiguration

    @Test
    void serverExposesExpectedTools() {
        var tools = mcpServer.listTools(null).tools();
        assertThat(tools).extracting(McpSchema.Tool::name)
            .contains("get-weather", "get-forecast");
    }
}
```

```java
@SpringBootTest
class McpClientIntegrationTest {

    @Autowired
    private McpSyncClient mcpClient;

    @Test
    void client_connectsToServer() {
        var result = mcpClient.initialize();   // no arguments on SDK 2.2.0
        assertNotNull(result);
        assertNotNull(result.serverInfo());
    }
}
```

### Key Testing Patterns

1. **Test tools as plain beans** — annotated methods are just methods; test them directly
2. **Use `@SpringBootTest`** for full integration tests with MCP server/client auto-config
3. **Use the `mcp-test` base classes or real transports** for isolated tests — the SDK's `Mock*Transport` classes are `src/test`-only and are not published
4. **Verify tool registration** — assert that `@McpTool` methods appear in the server's tool list
5. **Test request context** — verify that `McpSyncRequestContext` methods (logging, progress) work correctly
6. **Test security** — verify OAuth 2.0 and API key authentication on MCP endpoints
7. **Use `@SpringBootTest` with an injected `McpSyncServer` / `McpSyncClient`** for integration tests — there is no MCP test-slice annotation to lean on
