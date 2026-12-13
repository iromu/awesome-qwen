## Description: <br>
Author, extend, or review an Embabel realm — a git repo of declarative agent capabilities (types, virtual-join producers, APIs, views, events, agents, apps, skills) declared in a realm.ts the host evaluates directly (or a legacy realm.yml) that an Embabel host installs into a world. <br>

This skill is ready for commercial/non-commercial use. <br>

## Third-Party Community Consideration
<span style="color:#d73a49">This skill is not owned or developed by NVIDIA. This skill has been developed and built to a third-party's requirements for this application and use case; see link to Non-NVIDIA [Iván Rodríguez Murillo Agent Card](https://github.com/iromu/awesome-qwen).</span> <!-- VERIFY: The author e-mail in the frontmatter is a personal, non-NVIDIA address and the repository is a third-party awesome list; the card_link is the source repo because no separate vendor card exists. --> <br>

### License/Terms of Use: <br>
Apache 2.0 <br>
## Use Case: <br>
Developers and engineers authoring or extending Embabel realms — git repos of declarative agent capabilities installed into a world — wiring integrations as types, views and virtual-join producers, shaping cross-realm spine/hub joins and pushdown, and proving each view against a live host. <br>

### Deployment Geography for Use: <br>
Global <br>

## Requirements / Dependencies: <br>
**Requires API Key or External Credential:** [Yes] <br>
**Credential Type(s):** [API key, Other [secret bound by the realm owner]] <br>  

Do not include secrets in prompts/logs/output; use least-privilege credentials; rotate keys as appropriate. See skill body for more details. <br>

## Known Risks and Mitigations: <br>
Risk: Review before execution as proposals could introduce incorrect or misleading guidance into skills. <br>
Mitigation: Review and scan skill before deployment. <br>

## Reference(s): <br>
- [realm-ts.md](references/realm-ts.md) <br>
- [realm-yml.md](references/realm-yml.md) <br>
- [types.md](references/types.md) <br>
- [virtual-joins-producers.md](references/virtual-joins-producers.md) <br>
- [apis-keys-credentials.md](references/apis-keys-credentials.md) <br>
- [views-lenses-sources.md](references/views-lenses-sources.md) <br>
- [actions-goals.md](references/actions-goals.md) <br>
- [events-channels.md](references/events-channels.md) <br>
- [agents-personas.md](references/agents-personas.md) <br>
- [ts-handlers.md](references/ts-handlers.md) <br>
- [wasm-hosts.md](references/wasm-hosts.md) <br>
- [captured-realms.md](references/captured-realms.md) <br>
- [testing.md](references/testing.md) <br>
- [validation-ci.md](references/validation-ci.md) <br>
- [embabel-worlds/realm-spec (upstream spec of record, HEAD 9af3891)](https://github.com/embabel-worlds/realm-spec) <br>


## Skill Output: <br>
**Output Type(s):** [Code, Configuration instructions, Files] <br>
**Output Format:** [Markdown with inline YAML/TypeScript snippets (realm.ts declarations, keys.yml, views, producers) plus shell and CI workflow snippets] <br>
**Output Parameters:** [1D] <br>
**Other Properties Related to Output:** [None] <br>

## Evaluation Tasks: <br>
Validated against 3 internal eval cases in `evals/evals.json` (each with a query/prompt, should_trigger, expected_output and per-case assertions on realm.ts-as-preferred declaration, the canonical (input, ctx) handler signature, Entity/type-method modeling and mockGateway tests), plus 9 automated validator checks (schema/repository governance, semantic version, license, code risk, secrets, dead links/dependencies, Unicode, quality and script lint). <br>

## Evaluation Metrics Used: <br>
Reported benchmark dimensions: <br>
- Correctness: Whether the answer uses the real realm-spec surface (spec HEAD 9af3891) — realm.ts as the preferred declaration, the (input, ctx) handler signature, spine/hub vs parents semantics, pushdown and virtual-join rules — instead of invented APIs or the legacy realm.yml-only path. <br>
- Discoverability: Whether the skill fires on realm authoring work (scaffolding, types, producers, views, events, agents, apps, spine joins, captured realms, live-view testing) and stays silent on host-framework and generic Cypher work its 'When NOT to Use' section routes elsewhere. <br>
- Reliability: Whether the skill reaches the documented capability consistently across repeat runs, including the five shaping decisions and the hard rules (own-keys, stable ids, prompts tax, project [*], dryRun). <br>
- Efficiency: Whether the right reference file is opened per capability without unnecessary steps, and the skill stays within its token budget. <br>

Underlying evaluation signals used in this run: <br>
- `expected_output`: Per-case description of the realm structure, handler signature, type modeling or test setup the answer should produce. <br>
- `assertions`: Per-case checks on the exact declaration format, signature, modeling and test assertions the answer must state or avoid. <br>
- `should_trigger`: Routing check run in the activating direction — 3 cases expect the skill to activate. <br>



## Evaluation Results: <br>
| Dimension | Score | Grade | Type |
|---|---:|---|---|
| Overall quality | 97.0 | A | guide-only |
| Correctness | 95.0 | — | — |
| Discoverability | 95.0 | — | — |
| Reliability | 100.0 | — | — |
| Efficiency | 100.0 | — | — |

## Skill Version(s): <br>
1.1.0 (source: frontmatter) <br>


