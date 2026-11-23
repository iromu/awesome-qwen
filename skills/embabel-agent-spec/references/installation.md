# Installation & Version Lines

`embabel-agent-spec` lives in the **embabel-agent-experimental** repository
(`com.embabel.agent:embabel-agent-spec`). It is an add-on library on top of
`embabel-agent-api` — there is nothing to run by itself.

## The two version lines (verified 2026-11-22)

| Line | Coordinates | Status |
|------|-------------|--------|
| Published release | `com.embabel.agent:embabel-agent-spec:0.3.2` on Maven Central (published 2026-01-12) | Tied to `embabel-agent-api:0.3.2` — the **old** agent 0.3.x line |
| Current development | `main` branch of `embabel-agent-experimental`, version `1.5.5-SNAPSHOT` | Tracks the agent **1.5.x** line; repo CI runs a "Deploy Snapshots" workflow on merges to `main` |

Implications:

- If your app is on the modern Embabel agent 1.5.x (Spring Boot 3/4, `embabel-agent-starter-*`),
  the Central `0.3.2` artifact is the **wrong** line — it drags in agent-api 0.3.2. Use a snapshot
  (if your repo manager resolves this project's snapshot repository) or build the module from
  source against your agent version.
- The `embabel-agent-experimental-bom` mentioned in the repo README (`0.3.4-SNAPSHOT`) is **not
  published as a release** to Maven Central (repo1 returns 404 for it). Don't tell users to import
  the BOM from Central without checking whether it resolves first.

## Maven (published line)

```xml
<dependencies>
    <dependency>
        <groupId>com.embabel.agent</groupId>
        <artifactId>embabel-agent-spec</artifactId>
        <version>0.3.2</version>
    </dependency>
</dependencies>
```

## Gradle (published line)

```kotlin
dependencies {
    implementation("com.embabel.agent:embabel-agent-spec:0.3.2")
}
```

## Building from source (current 1.5.x line)

```bash
git clone https://github.com/embabel/embabel-agent-experimental.git
cd embabel-agent-experimental
mvn -pl embabel-agent-spec -am -DskipTests install
# then depend on com.embabel.agent:embabel-agent-spec:1.5.5-SNAPSHOT
```

The reactor parent pins the companion agent version via the `embabel-agent.version` property —
when building against a specific agent release, confirm (or override) that property so you don't
mix agent-api versions.

## Transitive dependencies

The module itself pulls in only:

- `com.embabel.agent:embabel-agent-api` (compile) — the framework it extends
- `com.fasterxml.jackson.dataformat:jackson-dataformat-yaml` and
  `com.fasterxml.jackson.module:jackson-module-kotlin` — YAML (de)serialization of step specs
- Kotlin stdlib is `provided` (supplied by the agent platform)

## Requirements

- **JDK 17+** (module CI builds on JDK 21)
- A Spring Boot Embabel application exposing an `AgentPlatform` bean — that is what
  `StepSpecAgentScopeBuilder` deploys into
- No database, no extra services. `BackgroundMessage` depends on `com.embabel.chat` classes that
  ship with agent-api.

## Sanity check

```kotlin
// If this compiles, the module and its version line are wired correctly:
import com.embabel.agent.spec.StepSpecAgentScopeBuilder
import com.embabel.agent.spec.yml.YmlStepSpecRepository
import com.embabel.agent.spec.compile.DefaultNaturalLanguageCompiler
```
