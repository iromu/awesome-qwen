# Upstream state (verified against this, not against the README)

| Fact | Value | Authority |
|------|-------|-----------|
| Repository | `https://github.com/embabel/dice` | `pom.xml` `<scm>` |
| Reference used | tag **`v0.5.0`** → commit `878e431`, 2026-12-07T22:54:22Z | GitHub API |
| Build | **Maven** (`pom.xml`, `mvnw`, `.mvn/`) - there is **no** `build.gradle` | `pom.xml` |
| Coordinates | `com.embabel.dice:dice-parent:0.5.0` - **released**, on Maven Central | `pom.xml`, Central `maven-metadata.xml` |
| Central versions | `0.2.0`, `0.3.0`, `0.4.0`, `0.5.0` (lastUpdated 2026-12-08) | Central |
| Tags | `v0.2.0` (d4eadb8), `v0.3.0` (e482fa8), `v0.4.0` (75db4e0), `v0.5.0` (4c1852a → `878e431`) | GitHub API |
| Build parent | `com.embabel.build:embabel-build-parent:2.0.5` - that `2.0.5` is the *parent*, not DICE | `pom.xml` |
| Neighbours | `embabel-agent 1.5.5`, `drivine 0.10.0`, `tuprolog 1.0.4`, Kotlin 2.2.21 | `pom.xml` properties |
| CHANGELOG | one section only: `## Unreleased` - 2586 lines covering 0.2.0 → 0.5.0, each entry tagged **additive** / **behavioral** / **breaking** | `CHANGELOG.md` |
| Corpus | `raw/dice-docs-0.5.0/` (this tree); prior corpus `raw/dice-docs-0.2.0/` pinned to `main` @ `870b9ab` | - |

## What changed since the 0.2.0 grounding

- **"No tags, no releases" is retired.** The maven-release-plugin cut `v0.3.0`, `v0.4.0` and
  `v0.5.0`; all are on Maven Central. Say "depend on `0.5.0`" - never `-SNAPSHOT`, never the
  Artifactory snapshot repo, unless you are tracking unreleased `main`.
- **The README's install block is now correct** (BOM + starter, groupId `com.embabel.dice`).
  The old "README coordinates are wrong twice over" fact applied to the 0.2.0-era README only.
  Still verify the README against `pom.xml` for whichever version you are on.
- **Version oracle** stays: `pom.xml` bytes and Central `maven-metadata.xml`, not commit messages.
  A tag is now a legitimate release ref, but check tag → commit before trusting it.
- **The CHANGELOG is the diff source.** It is one `## Unreleased` block (the release process does
  not rename it), so read the whole thing when moving between versions; entries carry their
  compatibility class and migration notes.

## Standing caveats

- Metamodel/governance, scoped reads, evidence, the store contract, audit history and source
  revisions are all labelled **EXPERIMENTAL (shape may change before 1.0)** by upstream. Carry
  that caveat; do not present them as settled API.
- The `dice` module declares `embabel-agent-api` and `embabel-agent-rag-core` as `provided`:
  your application brings the actual embabel-agent version at runtime; DICE only fixes the
  minimum it compiles against.
- Drivine is **not** binary-compatible across minor versions - a host resolves the one Drivine
  its libraries were built on (0.10.0 for DICE 0.5.0).