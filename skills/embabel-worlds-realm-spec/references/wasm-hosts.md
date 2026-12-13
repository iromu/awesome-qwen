# Execution hosts and wasm realms

A realm's executable surface runs on one of **three hosts**, named by the `host:`
field (`realm.ts` for new realms, `realm.yml` for legacy ones):

| Host | What runs | Choose it when |
|---|---|---|
| `native` | the realm's code in a sandbox the host provides: the compiled `dist/` JS modules on Node, or Python source for `runtime: python` | A Node bundle with no explicit host and no Wasm artifact or source can receive native placement. Handlers need npm dependencies or the full TS project layout |
| `docker` | the same code as `native`, always in a container the host runs | The handlers need a container boundary |
| `wasm` | `dist/handlers.wasm` in a host-controlled Wasm sandbox | Functions are small, per-dispatch latency matters, or the deployment offers no Node code sandbox |

**The reference host accepts only `docker` and `wasm` today** (published
`@embabel/realm-types` rejects `"native"`). Absent `host`, placement is inferred from
what's on disk:

| declared | on disk | placement |
|---|---|---|
| absent | `dist/handlers.wasm` present | wasm |
| absent | no wasm bundle, no handler source under `wasm/` | native |
| absent | `wasm/handlers.js` or `wasm/handlers.ts` present | wasm, built on load — handler source under `wasm/` **is** the declaration |
| `native` / `docker` | wasm bundle present | **conflict** |
| `wasm` | neither bundle nor source | **conflict** |

The same authored form runs on different hosts by changing one line. Placement never
changes: function names, namespaces, schemas, the `{ result }` / `{ error }` envelope,
signal identity, and the identity model (no host puts a credential or scope key inside
the unit). A handler that needs npm does not become a Wasm function by relabeling it.

## Authoring a wasm realm

By hand, at least two files: the realm declaration and the handlers. The manifest
below is the **legacy** registration path; a `realm.ts` realm declares its handlers in
the `handlers` record instead (`realm-ts.md` §handlers) and has no manifest.

```yaml
# realm.yml (legacy) — or `host: "wasm"` in realm.ts
name: ping
host: wasm
```

```js
// wasm/handlers.js
export async function ping(input, ctx) {
  return "pong";
}
```

```json
// dist/manifest.json
{
  "version": 1,
  "entries": [
    {
      "namespace": "ping",
      "name": "ping",
      "description": "Answers pong.",
      "inputSchema": { "type": "object", "properties": {} },
      "outputSchema": { "type": "string" }
    }
  ]
}
```

### Handler contract

A handler is `async (input, ctx)`: it **returns its result value directly** (the value
described by the manifest's `outputSchema`) or **throws** to fail. The host wraps the
return into the `{ result }` / `{ error }` wire envelope — authors never write the
envelope. A return value must be JSON-serializable; `undefined` serializes to a null
result.

Three supported forms: named export (one handler per function, input-first ctx
second), default-export object, or `defineHandler("name", async (input, ctx) => …)`
for files that cannot use export syntax. **Resolution is deterministic:** each
manifest function is looked up by `name` among the contributed functions; a name
contributed more than once is a load-time problem. **Discovery is the manifest's; the
module supplies implementations** — the host never executes guest code to discover
functions.

`input` is the dispatch input described by `inputSchema`: call arguments for an
on-demand call (no `trigger` key), or the trigger-discriminated event for a
signal-, cron- or wake-bound dispatch (`{trigger: "signal", signal: {…}}` /
`{trigger: "cron", firedAt}` / `{trigger: "wake", wokenAt, reason}`). The host
validates the complete input against the schema immediately before every dispatch;
invalid input records a failed dispatch and guest code does not run.

On the wasm host the canonical `(input, ctx)` signature is the **default ABI**
(`handlerAbi` absent reads `"input-ctx"` here, `"ctx-args-legacy"` on native/docker —
`ts-handlers.md` §handlerAbi).

| `ctx` member | Contract |
|---|---|
| `ctx.gateway.<namespace>.<method>(args)` | Calls back into the host's gateway surface — the same namespaces a TS handler or LLM-generated script sees. The guest never holds or presents a credential. |
| `ctx.log(message)` | Guest logging. |
| `ctx.reply({ text, idempotencyKey })` | Dispatch-scoped reply to the triggering channel thread. Returns `{ status }`: `SENT` \| `OUTCOME_UNKNOWN` \| `NOT_REPLYABLE` \| `NOT_PERMITTED` \| `EXPIRED` \| `CONNECTOR_UNAVAILABLE` \| `REJECTED`. |

**Statelessness applies to every form.** Every dispatch runs in a fresh instance —
nothing in the file survives between dispatches. Durable state lives in the graph,
through the gateway.

### What the guest has, and what it does not

| Available | Absent |
|---|---|
| `ctx.gateway.*`, `ctx.log`, plain JavaScript, JSON | Node (`require`, `process`, `fs`), npm packages |
| The function's `input` | Network sockets, filesystem, environment variables |
| | Any credential or scope key |

The absences are the point: a wasm function is pure logic over gateway calls. The
engine is an embedded modern-ECMAScript interpreter, not Node: the language and its
built-ins (`JSON`, `Promise`, `Math`) are there; host-shaped globals (`require`,
timers, `fetch`) are not. A handler that needs npm belongs on the `native`/`docker`
host (with the capabilities its placement admits).

### Single file, entry file, or a typed project

- **`wasm/handlers.js` — the zero-toolchain single file.** Plain JavaScript, no
  `package.json`. Compiled to `dist/handlers.wasm` on load. Legacy realms register
  via a hand-authored `dist/manifest.json`; a `realm.ts` realm registers via its
  `handlers` record. This is the floor.
- **`wasm/handlers.ts` — the `realm.ts` entry file (the new path).** Typed, and the
  reference source builder builds it (or `wasm/handlers.js`) on load. Handler schemas
  come from the `handlers` record; guest-code imports follow the handler-import rules
  (`ts-handlers.md` §handler imports).
- **`src/` — a legacy typed project.** Multiple handlers, shared helpers, real types;
  the author runs the build and ships the bundle. Types come from
  `@embabel/runtime-types` and the generated `.embabel/gateway.d.ts` (`embabel-realm
  sync` — still in flight). New source realms declare handlers only in `realm.ts` and
  do not ship their `src/` tree for loading.

### The module ABI (self-contained realms)

`wasm/handlers.js` is a convenience, not the contract — the contract is the module's
ABI, and any language that can target it (Rust, TinyGo, AssemblyScript, Zig, WAT) can
ship a self-contained realm. The host tells the two conventions apart by export
probe: a module exporting `embabel_dispatch` is a **reactor** (memory +
`embabel_alloc` + `embabel_dispatch`; response is one JSON envelope packed as
pointer/length in an i64); anything else runs as a **WASI command** (one request line
on stdin, NUL-framed protocol frames on stdout). Gateway calls go through the module's
`embabel` imports (reactor) or the stdin/stdout frames (command) — the guest never
holds a credential either way.

### Manifest schedules and type methods (wasm)

| Entry field | Meaning |
|---|---|
| `schedule` | A cron expression (Spring 6-field). Installation makes the schedule available but **does not activate it** — it starts only after adoption. A Manifest Schedule passes empty args (`{}`), so every `inputSchema` field must be optional. |
| `onType` | The function is a method on a declared type — callable as `<obj>.<name>(args)`. The handler receives the object as `input.self` and the caller's arguments as `input.args`. Does not combine with `schedule`. |

### Build on load

A realm that ships `wasm/handlers.js` or `wasm/handlers.ts` is compiled by the host
when the realm loads: a content fingerprint over source + declaration + toolchain
identity decides whether to rebuild; a failed build keeps the previous good bundle and
the declarative content loads, with a warning. **Don't commit bundles from a
`wasm/`-source realm** — the host rebuilds on load. A legacy `src/` project ships its
built bundle instead. A realm may also ship a prebuilt `dist/handlers.wasm` with no
source (**self-contained** realm — right when the module is compiled from a language
the host has no toolchain for).

### Limits

Dispatch time, guest memory, and payload sizes are bounded; crossing a bound is an
error the caller sees — never a truncation, never a hang. Reference host defaults:

- **90 s** dispatch timeout — work longer than the budget cannot run on this host.
- **64 MiB** guest memory for realm modules (the host's own Python Wasm executor gets
  512 MiB, but a module a realm ships never gets that cap).
- **8 MiB** per payload (args, result, every host-call request and response) —
  oversized payloads error rather than truncate.

Note the separate bound that bites authors most: the **captured handler schema
profile** holds a captured handler's input and result to **1 MiB each**, 32 nesting
levels and 65,536 characters per string — size handler batches against that, not the
payload limit.
