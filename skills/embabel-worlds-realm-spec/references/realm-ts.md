# `realm.ts` — the realm definition (preferred format)

**`realm.ts` is the preferred realm definition format; the host evaluates it directly.**
No tool converts it to YAML or manifests, and no generated declaration files are
committed. `realm.yml` + capability folders are **legacy**: still supported, no new YAML
features, and **ignored whenever a `realm.ts` is present** (reported, never merged). An
invalid `realm.ts` is refused with its diagnostic — it never falls back to YAML.

The full contract is `raw/realm-spec-docs-9af3891/TYPESCRIPT_REALMS.md`
(source selection, definition evaluation, handler imports) and `REALM_COMPOSITION.md`
(composition examples). This file is the routing map and the gotchas.

## The minimal shape

```ts
// realm.ts — data-only realm; no handlers, no build step
import { type Realm } from "@embabel/realm-types";

export default {
  name: "towns",
  version: "0.1.0",
  description: "Town gazetteer — route questions that name a town here.",
  tags: ["reference"],
  types: {
    Town: {
      properties: {
        name: { identity: true, description: "The town's name." },
        population: { type: "int", description: "Inhabitants." },
      },
    },
  },
} satisfies Realm;
```

- **`satisfies Realm`** type-checks the fields; **`defineRealm`** (from
  `@embabel/realm-types`) additionally checks that every handler a goal, producer, lens,
  channel or consumer names is declared. Both are SDK conveniences — the host re-checks
  everything regardless, including the resulting JSON Schema.
- The host provides `@embabel/realm-types` (bundled version `0.1.0`) without a
  `package.json`; an explicit dependency takes precedence and must pass the package-lock
  and integrity checks.
- The evaluated result must be finite JSON-like data: functions may BUILD it (loops,
  spread, helpers) but cannot remain in it. Evaluation is deterministic and side-effect
  free: no files (except permitted imports), no env, no clock, no randomness, no network,
  no processes.

## Source selection (what the host reads)

| Files present | Host behavior |
|---|---|
| `realm.ts` only | Evaluate it; validate the resulting declaration |
| `realm.ts` + legacy YAML/folders | Use ONLY the evaluated TypeScript declaration; report the ignored paths |
| Invalid `realm.ts` + valid YAML | Refuse the TypeScript declaration; NEVER fall back to YAML |
| No `realm.ts` | Read legacy `realm.yml` + folders (committed `dist/`, `dependencies/manifest.json`), subject to capability migrations |

Resources `realm.ts` explicitly references (SQL, handler source, an icon, a vendored API
document) are kept — source selection discards sibling *declarations*, not resources.

## Composition — one definition across many files

`realm.ts` is the entry point, not a file limit (`REALM_COMPOSITION.md`): records in
folders, one file per type, reusable fragments, `#` subpath imports mapped in the
realm's `package.json` `imports` object. Rules that bite:

- Definition imports may only be realm-relative TS/JS files or exact `#` subpath
  mappings resolving inside the realm. **No import may escape the realm**, including via
  symlink. A `tsconfig.json` path alias alone declares no runtime mapping.
- Type-only imports are erased and confer nothing.
- Object spread has ordinary TypeScript semantics: a later property replaces an earlier
  one and the host cannot recover the overwritten declaration — do not spread two
  fragments that declare the same key.

## Metadata fields

Beyond the legacy `realm.yml` set (`references/realm-yml.md`), `realm.ts` carries:

| Field | Rule |
|---|---|
| `execution` | `"conventional"` (default) or `"captured"` — captured selects the admission forms in `captured-realms.md` |
| `host` | `"wasm"`, `"native"` or `"docker"` placement hint. **The reference host and published types accept only `docker` and `wasm` today**; absent = inferred from what's on disk (see `wasm-hosts.md` §Placement) |
| `runtime` | `"typescript"` (default), also `"python"`, `"ruby"`, `"lua"`, `"compiled"`. A recognized language does not promise host support |
| `entry` | Realm-relative handler source path (no leading `/`, no `..`). Defaults to `wasm/handlers.ts` (or `.py`, or `wasm/src/lib.rs` for compiled guests). The reference builder builds only `wasm/handlers.ts` or `wasm/handlers.js` |
| `capabilities` | **Captured only.** Requested grants beyond handlers/resources. The one value is `"model"` — asks for the model call; the owner may grant none |
| `agents` | **Captured only.** Record keyed by agent `name`; each entry is the same agent document as `agents/<name>.yml` (its `prompt` and `spec.module` name files under `agents/`) |
| `skills` | **Captured only.** Shipped skill names under `skills/<name>/SKILL.md` |
| `requires` | Maven-bracket version ranges of realms this realm needs (`"crm-core": "[2.0.0,3.0.0)"`). **Proposed** — `REALM_REQUIREMENTS.md`. Grants nothing; unrelated to `dependencies` |

## Handlers

Handler schemas live in the `handlers` record (legacy manifests are legacy-only):

```ts
handlers: {
  incidents: {
    namespace: "oncall",
    description: "Unresolved incidents for a batch of services.",
    input:  { type: "object", properties: { serviceIds: { type: "array", items: { type: "string" } } }, required: ["serviceIds"] },
    output: { type: "object" },
  },
  sweep: { namespace: "oncall", schedule: "0 */15 * * * *" },  // 6-field cron; called with {}
},
```

The code lives in the **entry file** as exported functions named after the verbs —
`wasm/handlers.ts` by default — each `async (input, ctx)`. A `realm.ts` handler is
**always** `(input, ctx)`: there is no manifest and no `handlerAbi` (the reference
host's docker caveat for realm.ts Node bundles is in `ts-handlers.md` §handlerAbi).
`input`/`output` are bounded JSON Schema fragments — `$ref`, `pattern`, `format` and
`uniqueItems` refuse the binding. `onType` makes a handler a method on a graph label
(`className` names the sandbox class; refused on `wasm`). Declaring a handler grants
nothing — the owner approves each one at admission (captured).

Guest-code import rules for the entry file are separate from definition imports
(`TYPESCRIPT_REALMS.md` §handler imports): only NAMED relative imports resolving inside
the handler folder are accepted; bare packages, remote URLs, `#` mappings and anything
escaping the folder are refused before binding. **A handler reaches a dependency
module only through `ctx.deps`, never by importing it.**

## The handler context — what's new

`ctx.log`, `ctx.gateway.*`, `ctx.writePropose`, channel/consumer members as before.
Added at this spec head:

| Member | When | What |
|---|---|---|
| `ctx.call("ai_complete", req)` | realm declares `capabilities: ["model"]` | The model call (below). Reply `{ text, truncated }` |
| `ctx.call("agent_wake", { agent, routine, reason })` | realm-kind handlers, when the host lists `agent-wake/1` | One run of a function routine of this realm's own agent |
| `ctx.call("invocation_caller")` | when the host lists `invocation-caller/1` | Who caused the invocation (caller kind; for `agent`, its name + signed version) |
| `ctx.knowledge.recall(args)` / `ctx.knowledge.forget(args)` | every handler | Search / take back what this installation's knowledge sources added — `REALM_KNOWLEDGE.md` |

Any other `ctx.call` name is refused. A refusal carries one fixed message and never
says which rule failed — treat it as "not allowed at the moment" and carry on
(exception: `ctx.assistant.chat` rejects with a coded `AssistantRefusal`).

## The model call

```ts
const reply = await ctx.call("ai_complete", {
  prompt,                          // not blank
  role: "best",                    // "cheap" | "workhorse" | "best" | omitted = owner's default
  skills: ["chess-plans"],         // ≤ 8, this realm's own or the world's; the host supplies the text
  maxOutputTokens: 1200,           // positive whole number; longer replies come back truncated: true
});
```

The realm names a **role**, never a model. Refusal codes: `MODEL_NOT_GRANTED`,
`MODEL_SKILL_UNKNOWN`, `MODEL_CALL_BUDGET`, `MODEL_DAILY_BUDGET`,
`MODEL_PROMPT_TOO_LARGE`. Budgeted per dispatch, per day, and by the dispatch deadline.
**A captured handler has no `gateway.ai`** — that surface belongs to the conventional
code-mode sandbox; the model call is the captured path. Keep the realm working when the
owner grants no model.

## Knowledge, requirements, sessions — pointers

- **Realm knowledge** (`REALM_KNOWLEDGE.md`, normative): a `knowledge` block on a source
  the realm publishes to names the payload fields holding text and source key; the host
  folds events into the owner's world knowledge. The realm never writes a statement
  itself — `ctx.knowledge.recall` searches, `ctx.knowledge.forget` takes back what one
  source key added.
- **Realm requirements** (`REALM_REQUIREMENTS.md`, proposed): `requires` states which
  realms must be present, with version ranges; a world resolves one version of each and
  shows the owner the plan before installing.
- **Agent sessions / deliveries** (`AGENT_SESSIONS.md`, `DELIVERIES.md`, proposed):
  `actor_list` / `actor_run_read` / `actor_intent` and the `delivery_*` calls, usable
  only when the host advertises them in `ctx.host.capabilities`. See
  `agents-personas.md` §proposed capabilities.