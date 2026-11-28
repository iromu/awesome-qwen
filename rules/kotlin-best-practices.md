---
description: Enforce Kotlin style for Maven and Spring projects — Kotlin coding conventions, Java-callable APIs (@JvmOverloads, @JvmStatic companion functions, no extension-function-only APIs), withers instead of builders, immutability, placeholder logging, minimal comments, @Nested tests with mockk, and internal-by-default visibility
paths:
  - "**/*.{kt,kts}"
---

# Kotlin Best Practices

Style rules for the Kotlin side of a Maven-built Spring codebase; they fire whenever a `.kt` file is
read or edited. New code is Kotlin by default — an existing Java file stays Java (its own rule governs
it). Two ideas sit under most of these rules: match the style of the code already in the file, and keep
the public surface callable idiomatically from Java, because the project ships a Java-facing API.

## Rules

1. **Follow the style of the code you read** — mirror the surrounding file; where nothing local decides it, use Kotlin coding conventions and keep formatting consistent
2. **Keep Java interop idiomatic** — `@JvmOverloads` on functions with default parameters where callers should see the overloads, `@JvmStatic` on `companion object` functions that should read as statics
3. **Do not rely on extension functions for API** — they are invisible to Java callers. Expose `@JvmStatic` functions on a `companion object` (or a top-level object) instead; keep an extension only where it is genuinely Kotlin-only sugar
4. **No blank lines inside a function without good reason.** Good: separating two groups of ~5 lines that are genuinely distinct phases. Bad: line, blank, line, blank with no phase change
5. **Do not add licence headers** — the build inserts them
6. **Comment only what is non-obvious** — no narration of obvious code, no restating the type's purpose in its header comment. Names carry the meaning; make variable, function and type names self-documenting instead. Models tend to comment more than a human would; do not
7. **Use the Spring idiom** for both structure and naming — constructor injection over field injection, `@ConfigurationProperties` over hand-read `@Value`s, `XxxTemplate` / `XxxProperties` / `XxxAutoConfiguration` / `XxxException` naming, and the framework's own types rather than a hand-rolled equivalent
8. **Do not use builders** — they are a design smell. Use withers: functions returning a modified copy, as other fluent types in this ecosystem do; `data class` `copy()` is the idiomatic form
9. **Favour immutability** — `val` over `var`, `data class` for value types, no properties that mutate state after construction
10. **Use the latest GA version of every dependency** unless there is a specific reason not to, and say what that reason is in the commit
11. **Use placeholders in log statements at every level** — `logger.info("{} {}", a, b)`. A Kotlin string template builds the message eagerly, so it costs on the disabled path too
12. **Keep classes internal by default** — `internal` unless the type is clearly part of the public API; where an internal class must be `public` for a technical reason, annotate it `@ApiStatus.Internal`
13. **Structure tests with `@Nested` classes** and name each test function after the behaviour under test rather than describing it in `@DisplayName`. Do not couple tests to implementation details
14. **Use mockk for test doubles**
15. **Where you are unsure whether Java callers can use the API idiomatically, prove it** — add a Java test and Java test fixtures against the Kotlin type, so the interop is tested rather than assumed

## Examples

```kotlin
// ❌ Bad — default parameters and a companion factory are invisible to Java
//         as anything but a synthetic method with a DefaultConstructorMarker
class SearchRequest(val query: String, val topK: Int = 10, val rerank: Boolean = false) {
    companion object {
        fun of(query: String) = SearchRequest(query)
    }
}

// ✅ Good — @JvmOverloads emits the overloads, @JvmStatic emits a static factory
class SearchRequest @JvmOverloads constructor(
    val query: String,
    val topK: Int = 10,
    val rerank: Boolean = false,
) {
    companion object {
        @JvmStatic
        fun of(query: String): SearchRequest = SearchRequest(query)
    }
}
```

```kotlin
// ❌ Bad — an extension on the same data class as below. Java callers cannot
//         see it as a method; the only route is SearchSupportKt.withRetry(x, 3),
//         which is not idiomatic use from Java
fun SearchRequest.withRetry(attempts: Int): SearchRequest = copy(topK = topK * attempts)

// ✅ Good — a data class so copy() exists; the instance wither reads fluently in
//         Kotlin, the @JvmStatic mirror compiles to a static Java can call directly
data class SearchRequest(val query: String, val topK: Int, val rerank: Boolean = false) {
    fun withRetry(attempts: Int): SearchRequest = copy(topK = topK * attempts)

    companion object {
        @JvmStatic
        fun withRetry(request: SearchRequest, attempts: Int): SearchRequest =
            request.copy(topK = request.topK * attempts)
    }
}
```

```kotlin
// ❌ Bad — builders, and mutable state after construction
class SearchRequest(var query: String) {
    private var topK = 10
    private var rerank = false

    fun topK(topK: Int): SearchRequest { this.topK = topK; return this }
    fun rerank(rerank: Boolean): SearchRequest { this.rerank = rerank; return this }
}

// ✅ Good — immutable data class with withers; copy() is the wither
data class SearchRequest(val query: String, val topK: Int = 10, val rerank: Boolean = false) {
    fun withTopK(topK: Int) = copy(topK = topK)
    fun withRerank(rerank: Boolean) = copy(rerank = rerank)
}
```

```kotlin
// ❌ Bad — a string template formats the message even when the level is disabled,
//         plus blank lines that mark nothing
val message = "Search for $query returned ${results.size} hits"
logger.info(message)

var hits = results.filter { it.score > threshold }

hits = hits.sortedByDescending { it.score }

// ✅ Good — placeholders, and one blank line only where a second phase begins
logger.info("Search for {} returned {} hits", query, results.size)

var hits = results.filter { it.score > threshold }
hits = hits.sortedByDescending { it.score }
```

```kotlin
// ❌ Bad — flat tests described by @DisplayName, asserting on internals
class SearchTest {
    @Test
    @DisplayName("test empty query")
    fun `t1`() {
        assertEquals(0, service.internalState().counter)
    }
}

// ✅ Good — @Nested groups the context, the name states the behaviour,
//         mockk covers the collaborator, and the assertion is on observable output
class SearchTest {
    @Nested
    inner class WithAnEmptyQuery {
        @Test
        fun `returns no hits`() {
            val hits = service.search("")
            assertThat(hits).isEmpty()
        }
    }

    @Nested
    inner class WhenTheIndexIsUnavailable {
        @Test
        fun `falls back to the cache`() {
            every { index.search(any()) } throws IndexUnavailableException()
            assertThat(service.search("q")).isEqualTo(cachedHits)
        }
    }
}
```

```java
// ✅ Good — the Java fixture that proves the Kotlin API is usable idiomatically
//         from Java, kept as a Java test next to the Kotlin ones.
//         of() is the @JvmStatic factory, withTopK() the data-class wither.
class SearchRequestFromJavaTest {
    @Test
    void buildsOverloadsAndCopies() {
        var request = SearchRequest.of("q");
        var narrowed = request.withTopK(3);
        assertThat(narrowed.topK()).isEqualTo(3);
        assertThat(request.topK()).isEqualTo(10); // the wither left the original alone
    }
}
```
