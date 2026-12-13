---
name: embabel-worlds-realm-spec
description: Author, extend, or review an Embabel realm — a git repo of declarative agent capabilities (types, virtual-join producers, APIs, views, events, agents, apps, skills, personalities) declared in a realm.ts the host evaluates directly (or a legacy realm.yml) that an Embabel host installs into a world. Use this skill whenever the user mentions realms, realm.ts, realm.yml, realm-* repos, Embabel worlds, Virtual Cypher, virtual joins, producers, spines or hub keys, goal views, typed rows, captured realms, defineRealm, or asks to create/scaffold/extend/validate a realm, wire a new integration as a realm, or add an action, type, API, view, webhook, event source, agent, or app to one. Also use it to debug why a realm's queries return empty — that is almost always a join, producer, or pushdown mistake this skill covers.
metadata:
  author: "Iván Rodríguez Murillo <wantez@gmail.com>"
  version: 1.1.0
  category: framework
  tags:
    - embabel
    - realm
    - agent
    - knowledge-graph
    - declarative
---

# Embabel Realm Authoring

A **realm** is a git repository named `realm-*` of declarative definitions — a **`realm.ts`
the host evaluates directly** (preferred; `realm.yml` + YAML folders are legacy, ignored when
a `realm.ts` is present) — plus optional hand-authored TypeScript handlers. **No JVM
bytecode, no host config, no user credentials.** The host clones it into a world's
`realms/` directory and wires it into the running agent. The authoritative contract is
`github.com/embabel-worlds/realm-spec`; this skill is the map — read the named reference
before writing a file.

## Purpose

A spec-grounded guide for authoring correct Embabel realms: the right capability per
requirement, cross-realm joins that actually resolve, and proof against a live host —
not a realm that parses but answers nothing.

## When to use

- Creating, scaffolding, or extending an Embabel realm
- Adding any capability: action, type, API, producer, view, webhook, event source,
  command, agent, app, skill, persona, focus
- Wiring an external integration (REST/GraphQL/CRM/calendar) as a realm
- Debugging realm behaviour — especially "the query returns nothing"

## When NOT to use

- Building the host itself (Spring/Kotlin framework code) — this is the realm side
- Generic Cypher/Neo4j work with no Embabel host involved
- The **hosted execution contract** (governed captured-host security) — that is a
  separate spec (the hosted-execution document in the raw docs); this skill covers authoring

## Prerequisites

- **git** — a realm is a repository named `realm-*`; you work in a checkout of it
- **An Embabel host** (the reference appliance) with the realm installed, for the live
  test loop; **docker** for the CI validator image (`ghcr.io/embabel/assistant`)
- **Node + npm** only for TypeScript handlers (a `realm.ts` handlers entry under `wasm/`,
  or legacy `src/`) — declarative-only realms need no toolchain
- No API keys or credentials ever live in the realm — they are declared; the host or
  owner binds them (`references/apis-keys-credentials.md`)

## Instructions

1. Pick the authoring path ("First decision"): declarative, handlers, or captured.
   Default declarative; reach for code only when YAML cannot hold the invariants.
2. Make the five shaping decisions *before* writing files — each is expensive to reverse.
3. For each capability, open the matching row in the directory routing table and read
   that reference before writing the file.
4. Validate statically (`realm_validate` / CI validator — `references/validation-ci.md`),
   then run the live test loop ("The loop"): every view returns rows, every cross-realm
   join resolves, and the `tests/questions.yml` battery (incl. its adversarial half)
   passes if anyone types words at the realm.
5. Walk the verification checklist before calling the realm done.

## Examples

**Example 1 — scaffold a declarative integration.** "Wire my Linear account as a realm;
issues arrive by webhook and we poll every 10 minutes." → a `realm-linear/` repo from the
bundled `realm.ts` template; a `LinearIssue` type with `parents: [Signal]`; a vendored
Linear API (`auth: bearer`); a `webhook:` + `poll:` source over the required `Signal`
fields; a `keys.yml` entry with `validate:`; and the CI validation workflow.

## First decision: which authoring path?

| Path | What it is | When |
|---|---|---|
| **Declarative-only** | `realm.ts` describes everything (types, views, producers, APIs…); no code ships, no build step | Default — if a declarative capability can express it, use it |
| **Handlers-driven** | `realm.ts` `handlers` record + entry file (`wasm/handlers.ts`), or legacy `src/` | Only when declarative defs can't hold the invariants: lock guards, multi-call orchestration, type methods |
| **Captured realm** | `realm.ts` with `execution: "captured"` — host evaluates the file directly; each capability is its own owner approval | Recommended for **new** realms under governed hosts |

Legacy `realm.yml` + folders get no new features and are ignored when a `realm.ts` is
present — never ship both declarations of one realm. Handlers and declarative defs mix
freely in one `realm.ts`.

## Directory routing — read the reference before writing the file

| Want to… | Directory | Reference |
|---|---|---|
| The realm definition itself (new realms): metadata, types, handlers record, composition, `requires`, `capabilities` | `realm.ts` | `references/realm-ts.md` |
| Legacy realm metadata (name, version, category, maturity, icon, host, vocabulary) | `realm.yml` | `references/realm-yml.md` |
| Realm knowledge — publish what a realm learns; `ctx.knowledge.recall`/`forget` | a source's `knowledge:` block | `references/realm-ts.md` §knowledge |
| Quality bar and the audit that scores it | `embabel realm audit` | `references/validation-ci.md` §quality audit |
| An LLM step the planner chains | `actions/` (`stepType: action`) | `references/actions-goals.md` |
| A deterministic no-LLM rule over a signal | `actions/` (FQN `PolicyActionSpec`, `whenExpr`) | `references/actions-goals.md` |
| A multi-step workflow of actions | `goals/` | `references/actions-goals.md` |
| A domain / signal / mirror type | `types/` | `references/types.md` |
| A shared IDENTITY other realms attach to (spine), or attach records to a spine (hub) | `types/` `spine:` / `hub:` | `references/types.md` §Spines |
| A type populated eagerly from a connected system (mirror type) | `types/` with `parents: [Contact]` + `metadata:` | `references/types.md` §Population |
| Fetch a type **on demand** by traversal (virtual join) | `types/` `virtualJoins:` + `producers/` | `references/virtual-joins-producers.md` |
| Call an external REST/GraphQL API | `apis/` (+ vendored OpenAPI spec) | `references/apis-keys-credentials.md` |
| Ask for an API key (conventional realm) | `keys.yml` | `references/apis-keys-credentials.md` |
| Ask for a secret the owner binds (captured realm) | the credentials file at the realm root | `references/apis-keys-credentials.md` |
| A named, parameterized answer callers run by name — or a `goal:` the world plans, with `returns:` typed rows | `views/` | `references/views-lenses-sources.md` |
| A focused experience combining query + presentation | `lenses/` | `references/views-lenses-sources.md` |
| Declare how a collection behaves (size, filters, volatility) | `sources.yml` | `references/views-lenses-sources.md` |
| Hand-authored gateway methods / **type methods** | `realm.ts` `handlers` + entry file, or legacy `src/api/*.ts` | `references/ts-handlers.md` |
| A wasm-host realm (pure logic, no Node) | `wasm/handlers.js` or `src/` | `references/wasm-hosts.md` |
| Inbound events → typed `Signal`s (webhook + poll) | `events/` | `references/events-channels.md` |
| Legacy bare webhook → named action | `webhooks/` | `references/events-channels.md` |
| An MCP server (last resort — prefer `apis/`) | `mcp/` | `references/events-channels.md` |
| A slash command | `commands/` | `references/events-channels.md` |
| A provider connector (Discord, etc.) | `channels/` | `references/events-channels.md` |
| An agent whose routines react to signals/cron (or wakes) | `agents/` or realm.ts `agents` | `references/agents-personas.md` |
| Ask the owner's agents to work on items — sessions, deliveries (**proposed**) | `ctx.call` `actor_*` / `delivery_*` | `references/agents-personas.md` §proposed |
| Scheduled KG node enrichment | `decorations/` | `references/agents-personas.md` |
| An HTML app | `apps/` | `references/agents-personas.md` |
| A voice/persona | `personalities/` | `references/agents-personas.md` |
| A scoped chat surface | `focuses/` | `references/agents-personas.md` |
| On-demand LLM guidance | `skills/<name>/SKILL.md` | `references/agents-personas.md` |
| Tips the host UIs show this realm's users | `hints/` | `references/agents-personas.md` |
| Captured-realm specifics: admission, credentials, producers-as-handlers, model call | `realm.ts` `execution: "captured"` | `references/captured-realms.md` |
| Prove the realm works | `tests/questions.yml`, `tests/verify.sh`, `seed/` | `references/testing.md` |
| Validate in CI / install / conventions | the CI validation workflow | `references/validation-ci.md` |

## The five decisions that shape a realm

Make these **before** writing files. Each one is expensive to reverse.

### 1. Spine vs parent label (cross-realm identity)

The value of a realm is the question that needs **two** realms — *accounts with an open
ticket AND an overdue invoice* — and it only has an answer if both realms' records land
on the **same node**. That does not happen by accident, and when it fails it fails as an
**empty result with no error**. For each entity, ask: *if two systems each hold one, are
those two things or one?*

- **Two things → parent label.** Two systems' tickets are two tickets — declare
  `parents: [SupportCase]`.
- **One thing → spine.** A CRM and a billing customer for one company are two records
  *about* one account; `parents:` here yields one node per system with nothing joining them.

Find the spine in this order:

1. `Person` (by email) or `Organization` (by email domain) — built in. Put
   `hub: Person` on the email property. Done.
2. A spine an installed realm already declares — check what's in the world.
3. None fits → declare one in the **most general** realm that needs it (a vocabulary
   realm, not a product realm).

Then: put `hub:` on the property that identifies the **entity** (often not the one
identifying the **record** — keep `identity: true` on the source's own id). **Never
normalize on your side** — send the spine the raw value; its `normalize` is the one
definition of "the same". **Prove the join with a test that would fail**: assert a
NON-ZERO cross-realm count in `tests/verify.sh` (`references/types.md` §Spines).

### 2. Mirror vs virtual join (how data enters the graph)

- **Mirror (population)** — the host eagerly pulls the whole collection on a schedule.
  Right for small, stable connected collections (their CRM contacts).
- **Virtual join** — instances are fetched **on demand** on traversal, materialized
  transiently, then rolled back. Right for large/volatile collections where you only
  touch a slice: `virtualJoins:` on the type + a **producer** in `producers/`.

Key virtual-join rules (full detail in `references/virtual-joins-producers.md`):

- A `virtualJoins:` entry is declared under the **target type it produces**, never under
  its anchor — under the wrong type it silently never fires.
- A query reaches a virtual label only by **traversing a declared join from a bound
  anchor** — a naked `MATCH (t:Target)` is rejected.
- **Batch contract**: the producer takes ALL anchor keys at once — never N+1.
- **Declare EVERY filter the source can apply with `pushdown:`** — an undeclared filter
  is a per-anchor fetch and forfeits pushed `LIMIT`/`count()`; with no filters write
  `pushdown: []` (an absent key warns on every read as "not yet declared").
- Verify pushdown against the **live source** — some sources ignore unknown filters
  silently; call with and without the filter and confirm the counts differ.
- **How many and which are two views.** A view that counts AND `collect`s pays the
  collecting price — ship a counts view and a detail view.

### 3. API exposure: `apis/` over `mcp/`

Prefer a (vendored) OpenAPI spec in `apis/` whenever the integration is API-backed —
full typed request/response shapes, no Docker, instant start. Reach for `mcp/` only
when there is no API to vendor (local binary, stateful protocol) or the user brings
their own MCP server.

### 4. Descriptions are for an LLM planner

Every `description:` — realm, action, type, view, app — is read first by a planner, not
a human. Write it as routing signal: what it is, what it answers, when to pick it over
a sibling. Bulk workflow guidance belongs in a `skills/` SKILL.md (paid only when
activated), never in `prompts/` (paid on **every** chat turn for every user).

### 5. Testing: the declarative half has no unit tests

`npm test` covers `src/` handlers and says **nothing** about producers, virtual joins
and views — the part that usually breaks. A realm whose YAML parses and whose queries
silently return nothing is the normal failure, identical to "the source has no data".

- **Run every view against a live host and require rows** — ship it as a script under
  `scripts/`; call the host's own endpoints, never re-implement them.
- **If anyone types WORDS at the realm, ship `tests/questions.yml`** (natural-language
  battery, incl. the adversarial half where a generator invents).
- **If the realm ships an `agents/` colleague, test it AS the agent.**

Full procedure and host endpoints: `references/testing.md`.

## The loop

```
edit files → realm_validate → realm_refresh (or POST /api/v1/realms/{name}/update)
           → re-run the test harness
```

A realm referenced by local path is reloaded in place — no app restart. Static
validation answers "would this load?"; only a live run answers "does this join".

## Hard rules

- **Credentials stay in host-managed, owner-scoped storage.** Realms carry credential
  *references*, never values. A captured realm declares credentials; a conventional
  realm declares `keys.yml` entries. `token-env` is deprecated in favour of either.
- **A realm names only its own keys.** `token-env`, `webhook.signature-secret` and a
  producer's `*Env` may name only a `variable` its own `keys.yml` declares — any other
  name is refused at load; a realm can't reach another realm's key or the host env.
- **Stable ids.** Renaming a `name` (realm/action/type/command) breaks every installed
  world wired to it — that's a major version bump. **Naming**: lowercase-hyphenated ids,
  UpperCamelCase type names.
- **An identity is a spine; a record is a parent label.** Never `parents:` a spine;
  never normalize a shared key on your side; always assert a non-zero cross-realm count
  in `tests/verify.sh` — a broken join is an empty result, not an error.
- **An untested view is an unshipped view** — proven only by a live run against the
  real source.
- **`prompts/` is a tax on every turn** — keep it a one-line pointer; put workflow
  guidance in a `skills/` SKILL.md.
- **`project` paths use `[*]`, never `[0]`** — an indexed path projects null silently.
- **Declare types on fetched properties** — an undeclared property arrives as the source
  encodes it (quoted numbers stay strings and comparisons match nothing).
- **Scope agents to the job.** Start from `builtins: [memory, views]`, add a category
  only when the agent can't do its job without it — a wrong-tool reach is usually a
  handed tool.
- **Guard routine writes with `if (!dryRun)`** — reads are safe; effects are not.

## Verification checklist

Before calling a realm done:

- [ ] `realm_validate` (or the CI validator) passes with no errors; `embabel realm
      audit` scores clean of MUST-rule findings when the appliance CLI is available
- [ ] Every view returns non-zero rows against a live host and the response warnings are
      read — a 0-row result with a `PRODUCER_ERROR` / `FIELDS_WITHHELD` /
      `UNPUSHED_FILTER` note is a broken realm, not an empty source
- [ ] Cross-realm join asserted non-zero in `tests/verify.sh` (if the realm joins)
- [ ] Pushdown rules verified against the live source (counts differ with/without filter)
- [ ] `tests/questions.yml` present and passing, incl. the adversarial half (if anyone
      types words at the realm)
- [ ] Agent tested as the agent, with the tool surface a turn was offered checked (if the
      realm ships `agents/`)
- [ ] No credentials, host config, or host-privileged code anywhere in the repo
- [ ] `category` checked against the published list (`embabel/default-installation`)

## Limitations

- The spec is a **living draft**: *forward-looking* sections are settled shape still
  landing across hosts; capability support differs by host profile. Reference-host
  defaults (timeouts, size caps, badge rules) are informative, not contract.
- **Proposed, unimplemented capabilities**: agent sessions, deliveries, `requires` and
  binding realms are contract drafts no host implements yet — use their calls only when
  the host advertises them in `ctx.host.capabilities`. `host: native` is likewise
  forward-looking: the reference host accepts only `docker` and `wasm` today.
- This skill covers **authoring**; the hosted-execution and full Virtual Cypher engine
  contracts are separate documents. Planner/routing behaviour assumes the reference host.
- Nothing here authorizes bypassing host checks: credentials, owner approvals and
  bindings are enforced by the host, never by the realm.

## Troubleshooting

| Error / symptom | Cause | Fix |
|---|---|---|
| View returns 0 rows, no error | Join keys never match, or the join is declared under the anchor instead of the target type | Check `recordKeyField`/`keyField`; move the `virtualJoins:` entry under the type it produces; assert non-zero in `tests/verify.sh` |
| Naked `MATCH (t:Target)` refused | Virtual types are only reachable through a declared join from a bound anchor | Traverse `(:Anchor)-[:REL]->(t)` or pin the anchor with a literal |
| Cross-realm question answers empty | The two realms' records never resolve to one node (no spine) | Introduce `spine:` + `hub:` per `references/types.md` §Spines; never normalize on your side |
| Fetched nested properties are all null | A `project` path uses `[0]` or a JSONPath expression | Use `[*]` (yields a list) and plain paths; derive in Cypher |
| Pushdown "works" but the source is slow | The source ignores unknown filter keys and returns everything | Call the source with/without the filter and confirm the counts differ; declare only proven rules, or `pushdown: []` with a comment |
| A date filter never reaches the source | The value's spelling fails the rule's `valuePattern` and stays a graph-side filter | Read `PUSHDOWN_VALUE_UNMATCHED` in the warnings; declare the rule on the canonical UTC spelling (`yyyy-MM-ddTHH:mm:ssZ`) or use `granularity: day` for day-comparing sources |
| Agent answers from its own recall | Tool surface too wide, or the view description lacks the asking vocabulary | Narrow `builtins` categories, fix the view description; test as the agent and check the tool calls |

## Raw specification

Full spec text lives in `raw/realm-spec-docs-9af3891/` — grounded at spec HEAD `9af3891`
(2026-12-12); see its `INDEX.md` for the document list (which also diffs against the
`42235bd` grounding tree). The spec is the contract: where it and a reference here
disagree, it wins.

## Starter templates

Minimal starters are bundled at the paths the routing table names — copy them
into a new realm repo and adapt: `realm.ts` (the preferred declaration), the legacy
`realm.yml`, `keys.yml`, `sources.yml`, `wasm/handlers.js`,
`tests/questions.yml`, `tests/verify.sh`.
