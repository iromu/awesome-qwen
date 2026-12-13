# GraalVM Native Image Support

Spring AI MCP includes AOT native image support via `McpHints`
(`org.springframework.ai.mcp.aot`), a runtime hints registrar that registers the
nested classes of **three** schema families for reflection (verified against the
`v2.1.0` source of `McpHints.java`):

1. the legacy `io.modelcontextprotocol.spec.McpSchema`
2. the modern `io.modelcontextprotocol.modern.McpSchema` (2026-07-28 protocol —
   new in 2.1.0)
3. the modern `io.modelcontextprotocol.modern.JsonRpc` envelope types (new in 2.1.0)

## Automatic Registration

When the MCP starter is on the classpath, `McpHints` is auto-registered as a
runtime hints registrar. No manual configuration is needed.

```java
// McpHints.java — auto-registered by Spring Boot AOT (abridged, v2.1.0 source)
public class McpHints implements RuntimeHintsRegistrar {

    @Override
    public void registerHints(RuntimeHints hints, @Nullable ClassLoader classLoader) {
        var mcs = MemberCategory.values();   // all member categories
        for (var tr : AiRuntimeHints.findInnerClassesFor(McpSchema.class)) {
            hints.reflection().registerType(tr, mcs);
        }
        // 2026-07-28 ("modern") schema and JSON-RPC envelope types
        for (var tr : AiRuntimeHints.findInnerClassesFor(io.modelcontextprotocol.modern.McpSchema.class)) {
            hints.reflection().registerType(tr, mcs);
        }
        for (var tr : AiRuntimeHints.findInnerClassesFor(io.modelcontextprotocol.modern.JsonRpc.class)) {
            hints.reflection().registerType(tr, mcs);
        }
    }
}
```

## What Gets Registered

### Legacy `io.modelcontextprotocol.spec.McpSchema`

The legacy `McpSchema` class hierarchy includes all MCP protocol types:

- `InitializeRequest`, `InitializeResult`, `InitializeError`
- `ListToolsRequest`, `ListToolsResult`, `Tool`, `ToolResult`
- `CallToolRequest`, `CallToolResult`, `TextContent`, `ImageContent`, `EmbeddedResource`
- `ListResourcesRequest`, `ListResourcesResult`, `Resource`, `ResourceContents`
- `ReadResourceRequest`, `ReadResourceResult`, `TextResourceContents`, `BlobResourceContents`
- `ListPromptsRequest`, `ListPromptsResult`, `Prompt`, `PromptMessage`, `TextContent`
- `GetPromptRequest`, `GetPromptResult`
- `ListResourceTemplatesRequest`, `ListResourceTemplatesResult`, `ResourceTemplate`
- `SubscribeRequest`, `UnsubscribeRequest`
- `Notification` types: `LoggingMessageNotification`, `ProgressNotification`, `ResourcesChangeNotification`, `PromptsChangeNotification`, `ToolListChangedNotification`
- `SamplingRequest`, `SamplingResult`, `CreateMessageRequest`, `CreateMessageResult`
- `ElicitRequest`, `ElicitResult`
- All nested schema classes

### Modern `io.modelcontextprotocol.modern.McpSchema` and `JsonRpc` (new in 2.1.0)

Because 2.1.0 added the modern (2026-07-28) protocol beside the legacy stack, the
registrar also walks the modern schema — the outcome types (`CallToolOutcome`,
`ReadResourceOutcome`, `GetPromptOutcome`, …), the elicitation and input-required
types, `CacheScope` and the rest of the modern protocol types — plus the modern
`JsonRpc` envelope types used for the POST-only request/response shapes. You do not
register these yourself; they ride on the same auto-registration above.

## Build Configuration

### Maven

No additional configuration needed. The native image plugin picks up the hints
automatically (`org.graalvm.buildtools:native-maven-plugin`; the Spring Boot
parent manages its version):

```xml
<plugin>
    <groupId>org.graalvm.buildtools</groupId>
    <artifactId>native-maven-plugin</artifactId>
</plugin>
```

### Gradle

No additional configuration needed.

```groovy
id 'org.graalvm.buildtools.native'
```

## Known Limitations

### JSON Serialization

While `McpSchema` classes are registered for reflection, custom JSON serializers
or deserializers may need additional configuration. If you use a custom `JsonMapper`
with the transport, ensure custom types are also registered.

### Dynamic Tool Definitions

Tools added dynamically at runtime (not via `@McpTool` annotations) may require
additional reflection hints if they use custom parameter types. Register these
manually — the hint API is `org.springframework.aot.hint` (`TypeReference`,
`MemberCategory`; there is no `ReflectionHintMode` type):

```java
public class CustomHints implements RuntimeHintsRegistrar {

    @Override
    public void registerHints(RuntimeHints hints, ClassLoader classLoader) {
        hints.reflection().registerType(TypeReference.of(MyCustomToolParam.class),
            MemberCategory.values());
    }
}
```

## Troubleshooting

### "Class not registered for reflection"

If you encounter reflection errors at runtime, manually register the class:

```java
@ImportRuntimeHints(McpHints.class)
@SpringBootApplication
public class MyApplication {
    public static void main(String[] args) {
        SpringApplication.run(MyApplication.class, args);
    }
}
```

### "Cannot instantiate MCP schema class"

Ensure the MCP starter is on the classpath. The hints are only registered when
the starter dependency is present.

### Custom JSON Mapper Issues

If using a custom `JsonMapper`, verify that all custom types used in tool
parameters and return values are registered for reflection and JSON serialization.
