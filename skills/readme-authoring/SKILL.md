---
name: readme-authoring
description: Write, rewrite, shrink, or audit a repository README.md — the project's front page. Use whenever the user mentions a README or readme, asks to "document the project", "write an intro for the repo", or "explain what this repo does", complains a README is too long, too short, stale, or reads like marketing, or asks what belongs in a README versus docs/. Do NOT use for docs-site pages (Diátaxis), quickstart guides, code comments, or vendored subtrees — this skill owns the single front-page file.
metadata:
  author: "Iván Rodríguez Murillo <wantez@gmail.com>"
  version: 1.3.0
  category: documentation
  tags: [readme, documentation, onboarding, docs-structure]
---

# README Authoring

## Purpose

Own the repository README.md — the project's front page. A README answers three questions for a cold reader, in the first screenful:

1. **What is this, and why does it matter?** — one value-proposition sentence, then the consequence.
2. **What does it look like in practice?** — one real artifact, shown, not described.
3. **How do I run it?** — one command, copied from a real build file or executed for real.

Everything else is a pointer into docs/. A README that needs scrolling to deliver these three answers has the wrong content in it — the rest belongs in dedicated pages, linked, not inlined.

## When NOT to Use

- Writing or restructuring `docs/` pages, tutorials, how-to guides, or reference pages — that is a different register (Diátaxis); this skill owns only the front-page file
- Quickstart or environment-setup guides — those are dedicated pages the README links to, never sections inside it
- Code comments, docstrings, or inline API documentation
- Package or registry descriptions (`package.json` `description`, PyPI summary) — a metadata blurb, not a README
- READMEs of vendored or third-party subtrees you do not maintain — changes belong upstream

## Prerequisites

What the workflow consumes from the repo — when one is missing, say so rather than inventing a substitute:

- Build files or manifests (`Makefile`, `package.json`, `pom.xml`) to ground commands and versions. A repo with no build files has no grounded commands to write.
- A destination for moved detail: `docs/` pages or a wiki. Shrinking without a destination loses information — create one page, or defer the cut.
- For step 6, a fresh reader (an agent or a teammate). Without one, cold verification degrades to grounding-by-reading.

## Instructions

### 1. Read before writing

Survey the repo first: layout, existing README, `docs/` structure (does a canonical reference page already exist for the thing you're tempted to document?), and the actual entry points in `Makefile`, `package.json`, `pom.xml`, or equivalent. Never invent a command — every command in the README comes from a real build file or was run. Version numbers come from manifests, not memory.

### 2. Decide the layer split

The README introduces; `docs/` is the durable reference; a wiki or AGENTS.md carries orientation. Operational detail — module tables, per-component run commands, env-var recipes, endpoint lists — goes to `docs/` and gets a one-line pointer. When shrinking a README, also update the files that assert what it contains (AGENTS.md, a docs index, a wiki overview); they go stale the moment the README shrinks and a stale claim about the README is worse than no claim.

### 3. Draft the structure

Adapt this skeleton to the project; every section earns its place or gets cut:

```markdown
# <Project name>

<p align="center"><img src="..." alt="...descriptive, not decorative..." /></p>

**<One-sentence value proposition, bolded.>** <Two or three sentences: the
mechanism and the consequence — what becomes possible that was not before.>

<Three bullets max: the invariants or ideas that carry most of the design.>

## <The artifact>            ← one real example: a folder tree, a file's
                              actual contents, one worked invocation
## The surfaces              ← what forms the product ships in (if more than one)
## Run it                    ← one container/deploy command, one from-source
                              command, each with what it actually brings up
## What ships                ← one pointer to the module map, not a table
## Docs                      ← linked list of the pages that hold the detail
## License
```

Lead with the concrete: real syntax, real output, a diagram whose alt text describes the content. State the consequence of a design choice ("an agent is a folder, not a binary"), not a feature list.

Field checklists add elements the skeleton does not name — each earns its place or gets cut (from the section list at [makeareadme.com](https://www.makeareadme.com/) and the patterns shared by the examples curated in [matiassingers/awesome-readme](https://github.com/matiassingers/awesome-readme)):

- **Badges** — only ones that carry live metadata: CI status, version, license. Decorative badges are noise.
- **A demo visual** — for a tool with a visible surface, the "real artifact" can be a screenshot, an animated GIF of it in action, or a live demo link instead of a code block; a GIF demonstrates what the project does at a glance.
- **Requirements** — under "Run it", when a novice reader needs them: language version, OS, dependencies.
- **Support** — one line: where to get help (issue tracker, chat room, email).
- **Project status** — a note at the top only when development has slowed or maintainers are being sought.
- **A table of contents** — only when the README genuinely must be long; shrinking is still the first move, and collapsible sections (`<details>`) beat a long TOC.
- **Contributing** — a one-line pointer, or let a `CONTRIBUTING.md` carry it; GitHub links to it automatically.

The full catalog — per-section rationale and cut criteria, description and usage conventions, companion files (`CONTRIBUTING.md`, `CHANGELOG.md`, issue/PR templates), naming and placement, terminal-GIF tooling, and the essays worth reading — is in [references/best-practices.md](references/best-practices.md). Consult it whenever a structural decision is not covered above; catalog inclusion is never an obligation.

Shrinking moves detail, it does not delete it: content that does not earn first-screenful space goes to `docs/` or the wiki with a one-line pointer. The information survives; the front page stays clean.

### 4. Ground every claim

- Every path referenced exists on disk; every command exists in a build file or was executed.
- A command that exists in a build file is necessary but not sufficient — it must also work as advertised. Check quoting and variable-expansion traps before presenting it: a target like `run: tool "$(ARGS)"` passes two filenames as one quoted word, so `make run ARGS="a.log b.log"` cannot work. If behavior cannot be verified by execution, reason through the build file's expansion rules or cut the command.
- Examples are real: actual file contents copied from disk, not placeholders or "illustrative" versions. A fabricated example in a README is a bug, not a shortcut.
- Every default, port, constant, and allowed value traced to its source or config; if you find a stale claim while editing, correct it in the same commit.
- Relative links resolve from the README's directory.

### 5. Prose pass — it must not read like an AI essay

Remove: meta-labels about the document's own provenance ("curated guide", "assembled from", changelog voice); negation-then-affirmation punchlines ("This is not simply X. It is Y."); presentational preambles ("it is worth acknowledging…"); sycophantic sign-offs; hedged filler; numbered report-style headings in what should be flowing prose. Describe the subject directly and let the examples carry the weight.

### 6. Verify cold

Hand the README (plus the docs pages it points to) to a fresh reader — an agent or a teammate who has seen nothing else — and ask them to get to first success or to author one artifact using only it. Fix whatever they trip on before landing. This catches the claims that sound right and are wrong, which is the failure mode grounding-by-reading alone misses.

## Examples

A transformation pattern, illustrative rather than from a real repo. Input — the README's second screenful is this:

> ## Modules
> | auth | `make run ARGS="auth serve"` | token service |
> | api | `make run ARGS="api serve"` | REST gateway |
>
> Set `API_PORT=8081` to override the default port. Full details live in the team wiki.

Output — grounded, pointed, short; every command still comes from the input:

```markdown
## Run it
`make run ARGS="api serve"` starts the gateway; override its port with `API_PORT`.
The full per-module command table lives in [docs/modules.md](docs/modules.md).
```

## Special cases

**A module that owns a data format.** Document the format once, in one canonical place. If a durable reference page exists (`docs/reference/...`), the module README is a short summary plus a pointer — not a second copy left to drift. If no canonical reference exists, the README carries the full per-key table (required marker, default, description, example), verified against the model records and validator.

**Module-level READMEs in a multi-module repo.** Every module carries one. Two patterns: an *aggregator* page for a family (the module map, the dependency rules, a table of children) and a *leaf* page per module (what it owns, its public surface, how it relates to siblings). Ground both in the poms and source — the wave that produced this pattern traced every endpoint, route, port, and constant to code, and the review caught false generalizations ("the POCs declare no starters" contradicted by two of the POCs).

**README vs. quickstart vs. general docs.** The README's "Run it" is one or two commands. The full quickstart — environment setup, keys, failure branches — is its own page; link to it. General documentation structure (tutorials, how-to, explanation, reference) is a different register entirely; if the project has a docs site with its own organisation rules, follow those and keep the README out of their lane.

## Common Issues

- **The shrunk README still reads like marketing.** Cause: the prose pass (step 5) was skipped — meta-labels or negation-then-affirmation lines survive in the value proposition. Fix: re-run step 5 against the result; its removal list is the detection checklist.
- **A command fails on a cold reader's machine.** Cause: it was written from memory instead of a build file, or it was copied from a build file whose expansion rules were never checked (quoting traps). Fix: trace it to the manifest, reason through its expansion, or run it once; if none is possible, cut it.
- **A docs/ pointer is dead.** Cause: the moved content was never actually moved. Fix: resolve every pointer before landing — step 4's link check covers the README's own links, and relocated pointers are part of that.

## Limitations

- Guide-plus-reference: the workflow and detection lists live in SKILL.md; the full best-practices catalog lives in `references/best-practices.md`. No scripts are bundled.
- Owns the front-page file only. Rebuilding `docs/`, wiki structure, or quickstart failure branches is out of scope; the skill points at them, it does not write them.
- Grounding is only as good as the repo's evidence: no build files, manifests, or docs means nothing to ground against, and the honest output is "gather evidence first."
- Cold verification needs an available fresh reader; without one, the guarantee weakens to what grounding-by-reading catches — which misses claims that sound right and are wrong.