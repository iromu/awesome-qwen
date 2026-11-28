---
description: Enforce Java style for Maven and Spring projects — clarity over cleverness, no builders but withers, immutability, modern Java (var, records, switch expressions, text blocks), placeholder logging, minimal comments, @Nested JUnit tests with Mockito, and internal-by-default visibility
paths:
  - "**/*.java"
---

# Java Best Practices

Style rules for a Maven-built Spring codebase. They fire whenever a `.java` file is read or edited, so
they govern both new types and edits to existing ones. Two ideas sit under most of them: match the style
of the code already in the file, and prefer the boring Spring-standard shape over a novel one.

## Rules

1. **Follow the style of the code you read** — mirror the surrounding file's conventions; where nothing local decides it, favour clarity over cleverness
2. **No blank lines inside a method without good reason.** Good: separating two groups of ~5 lines that are genuinely distinct phases. Bad: line, blank, line, blank with no phase change
3. **Do not add licence headers** — the build inserts them
4. **Comment only what is non-obvious** — no narration of obvious code inline, no restating the type's purpose in its header comment. Naming carries the meaning; make variable, method and type names self-documenting instead. Models tend to comment more than a human would; do not
5. **Use the Spring idiom** for both structure and naming — constructor injection over field injection, `@ConfigurationProperties` over hand-read `@Value`s, `XxxTemplate` / `XxxProperties` / `XxxAutoConfiguration` / `XxxException` naming, and the framework's own types where they exist rather than a hand-rolled equivalent
6. **Do not use builders** — they are a design smell. Use withers: methods that return a modified copy, as other fluent types in this ecosystem do
7. **Favour immutability** — `final` fields, `record`s for value types, no setters that mutate state after construction
8. **Use modern Java** — `var` for locals, `record` for data carriers, switch expressions with `->` arms (exhaustive over a `sealed` hierarchy, so no `default`), text blocks
9. **Use text blocks rather than string concatenation** for any multiline string
10. **Use the latest GA version of every dependency** unless there is a specific reason not to, and say what that reason is in the commit
11. **Use placeholders in log statements at every level** — `logger.info("{} {}", a, b)`, never `logger.info("computed " + string)`. Eagerly built message strings cost on the disabled path too
12. **Keep classes internal by default** — package-private unless the type is clearly part of the public API; where an internal class must be `public` for a technical reason, annotate it `@ApiStatus.Internal`
13. **Structure tests with `@Nested` classes** and name each test method after the behaviour under test (`throwsWhenThePromptIsEmpty`) rather than describing it in `@DisplayName`. Do not couple tests to implementation details
14. **Use Mockito for test doubles**

## Examples

```java
// ❌ Bad — a builder for three fields, and a mutable result
public final class SearchRequest {
    private String query;
    private int topK;
    private boolean rerank;

    private SearchRequest(Builder b) { /* ... */ }

    public static class Builder {
        public Builder query(String query) { this.query = query; return this; }
        public Builder topK(int topK) { this.topK = topK; return this; }
        public SearchRequest build() { return new SearchRequest(this); }
    }
}

// ✅ Good — a record plus withers: immutable, and each call states what changes
public record SearchRequest(String query, int topK, boolean rerank) {
    public SearchRequest withTopK(int topK) {
        return new SearchRequest(query, topK, rerank);
    }

    public SearchRequest withRerank(boolean rerank) {
        return new SearchRequest(query, topK, rerank);
    }
}
```

```java
// ❌ Bad — string concatenation evaluated even when the level is off,
//         plus an explicit type where var reads better
String message = "Search for " + query + " returned " + results.size() + " hits";
logger.info(message);
List<Hit> hits = new ArrayList<Hit>();

// ✅ Good — placeholders are only formatted if the statement is enabled
logger.info("Search for {} returned {} hits", query, results.size());
var hits = new ArrayList<Hit>();
```

```java
// ❌ Bad — concatenation for a multiline literal
var prompt = "You are a helpful assistant.\n"
        + "Answer in " + language + " only.\n"
        + "Do not mention the tools you used.\n";

// ✅ Good — text block; the interpolation stays a single formatted expression
var prompt = """
        You are a helpful assistant.
        Answer in %s only.
        Do not mention the tools you used.
        """.formatted(language);
```

```java
// ❌ Bad — public though nothing outside the package should call it,
//         comments narrating each statement, blank lines between every line
public class UserLookup {
    // Increment the counter
    hits = hits + 1;

    // Fetch the user
    var user = repository.findById(id).orElseThrow();

    // Log it
    logger.info("fetched {}", user);
}

// ✅ Good — package-private; names carry the meaning; a single blank line marks
//         the phase change; the one comment states a constraint code cannot express
class UserLookup {
    User findById(String id) {
        var cached = cache.get(id);
        if (cached != null) {
            return cached.user();
        }

        // A second read here would reset the quota window, so misses go through the repository once
        var user = repository.findById(id).orElseThrow();
        logger.info("cache miss for {}", id);
        return user;
    }
}
```

```java
// ❌ Bad — flat tests described by @DisplayName, asserting on internals
class SearchTest {
    @Test
    @DisplayName("test empty query")
    void test1() {
        assertEquals(0, service.internalState().getCounter());
    }
}

// ✅ Good — @Nested groups the context, the method name states the behaviour,
//         and the assertion is on observable output
class SearchTest {
    @Nested
    class WithAnEmptyQuery {
        @Test
        void returnsNoHits() {
            var hits = service.search("");
            assertThat(hits).isEmpty();
        }
    }

    @Nested
    class WhenTheIndexIsUnavailable {
        @Test
        void fallsBackToTheCache() {
            when(index.search(any())).thenThrow(new IndexUnavailableException());
            assertThat(service.search("q")).isEqualTo(cachedHits);
        }
    }
}
```
