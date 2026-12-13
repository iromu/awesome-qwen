// Starter template — the realm definition (PREFERRED format).
// The host evaluates this file directly: no synthesis step, no generated
// declaration files, no manifest. A legacy realm.yml + folders are IGNORED
// when this file is present — never ship both declarations of one realm.
//
// `satisfies Realm` type-checks the fields; `defineRealm` (also from
// "@embabel/realm-types") additionally checks that every handler a goal,
// producer, lens, channel or consumer names is declared. Both are SDK
// conveniences — the host re-checks everything regardless.
//
// Full contract: raw/realm-spec-docs-9af3891/TYPESCRIPT_REALMS.md;
// routing map: references/realm-ts.md.
//
// For governed hosts add `execution: "captured"` — every capability becomes
// its own owner approval, and credentials are declared for the owner to bind
// (references/captured-realms.md).

import { type Realm } from "@embabel/realm-types";

export default {
  name: "example",
  version: "0.1.0",
  description: "Example integration — one line, written for an LLM planner",
  tags: ["integrations"],
  // host: "wasm",            // optional placement hint: wasm | native | docker
  //                          // (reference host accepts docker|wasm today; absent = inferred)

  // Data-only declarations (no handlers) need no build step:
  types: {
    Example: {
      properties: {
        key: { identity: true, description: "The record's own id." },
        title: { description: "What one record is, in the first 320 characters of the type description." },
      },
    },
  },

  // Views: a `cypher:` body, or a `goal:` — the final read query only, which
  // the world plans the steps to reach and pins per world. `returns:` types
  // the columns inference cannot reach. A realm ships `goal:` alone.
  // views: {
  //   ExampleCount: { description: "How many examples.", cypher: "MATCH (e:Example) RETURN count(e) AS n" },
  // },

  // Handlers: schemas live in the `handlers` record; the code lives in the
  // ENTRY file (default wasm/handlers.ts) as exported functions named after
  // the verbs, each `async (input, ctx)` — the canonical signature on every
  // host. Bounded JSON Schema fragments only (no $ref/pattern/format).
  // handlers: {
  //   ping: { namespace: "example", description: "Answers pong.",
  //           input: { type: "object" }, output: { type: "string" } },
  // },

  // Captured realms only:
  // execution: "captured",
  // capabilities: ["model"],   // asks for the model call (ctx.call("ai_complete", …));
  //                            // the owner may grant none — keep working without it
  // requires: { "crm-core": "[2.0.0,3.0.0)" },   // PROPOSED — ignored by hosts that don't know it
} satisfies Realm;