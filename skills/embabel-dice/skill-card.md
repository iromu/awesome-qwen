## Description: <br>
Build proposition-based knowledge graphs and agent memory with Embabel DICE (Domain-Integrated Context Engineering), which extracts confidence-weighted propositions from text, stores them as the system of record through a BOM + starter install, and projects them to graph, Prolog, agent-memory and report backends, with optional scoped reads, evidence assembly, schema-drift governance and audit history. <br>

This skill is ready for commercial/non-commercial use. <br>

## Third-Party Community Consideration
This skill is not owned or developed by NVIDIA. This skill has been developed and built to a third-party's requirements for this application and use case; see link to Non-NVIDIA [Iván Rodríguez Murillo Agent Card](https://github.com/iromu/awesome-qwen). <br>

### License/Terms of Use: <br>
Apache 2.0 <br>
## Use Case: <br>
Developers and engineers adding a proposition-based memory and knowledge-graph layer beneath an Embabel agent: choosing the real DICE modules, BOM and starter (in-memory, Neo4j or SQLite), wiring PropositionPipeline, entity resolution with NameNormalizer and proposition or scoped queries, attaching the Memory facade or ScopedMemory to an agent call, governing a schema with drift checks and quarantine, and exposing the recall tools over MCP. <br>

### Deployment Geography for Use: <br>
Global <br>

## Requirements / Dependencies: <br>
**Requires API Key or External Credential:** [Yes] <br>
**Credential Type(s):** [API key] <br>  

Do not include secrets in prompts/logs/output; use least-privilege credentials; rotate keys as appropriate. See skill body for more details. <br>

## Known Risks and Mitigations: <br>
Risk: Review before execution as proposals could introduce incorrect or misleading guidance into skills. <br>
Mitigation: Review and scan skill before deployment. <br>

## Reference(s): <br>
- [audit-history.md](references/audit-history.md) <br>
- [entity-resolution.md](references/entity-resolution.md) <br>
- [evidence.md](references/evidence.md) <br>
- [mcp-exposure.md](references/mcp-exposure.md) <br>
- [memory.md](references/memory.md) <br>
- [metamodel.md](references/metamodel.md) <br>
- [modules.md](references/modules.md) <br>
- [pipeline.md](references/pipeline.md) <br>
- [projections.md](references/projections.md) <br>
- [scoped-reads.md](references/scoped-reads.md) <br>
- [upstream-state.md](references/upstream-state.md) <br>


## Skill Output: <br>
**Output Type(s):** [Code, Configuration instructions, Analysis] <br>
**Output Format:** [Markdown with inline Kotlin/Java code blocks plus YAML property configuration under the documented prefixes] <br>
**Output Parameters:** [1D] <br>
**Other Properties Related to Output:** [None] <br>

## Evaluation Tasks: <br>
Validated against 12 internal eval cases in `evals/evals.json` (10 positive-trigger and 2 negative-trigger cases, each with an expected-output description and per-case assertions on BOM + starter coordinates, pipeline/entity-resolution and Memory-facade usage, SQLite backend selection, scoped reads, drift quarantine and NameNormalizer behaviour — including checks that it does not invent artifactIds, property prefixes or query factories, and does not use the deprecated store.type switch or the removed Memory.toolObject()), plus 9 automated validator checks (schema/repository governance, semantic version, license, code risk, secrets, dead links/dependencies, Unicode, quality and script lint). Re-scoring pending after the 0.5.0 re-distillation; prior-run scores omitted. <br>

## Evaluation Metrics Used: <br>
Reported benchmark dimensions: <br>
- Correctness: Whether the module names, starters, property prefixes, annotations and API identifiers the answer uses match pinned DICE 0.5.0 upstream (BOM + starter install, deprecated embabel.dice.store.type, the six real prefixes, the ten published modules) rather than the 0.2.0-era snapshot-repo guidance. <br>
- Discoverability: Whether the skill fires on DICE work — propositions, entity resolution, memory/projection, scoped reads, evidence, MCP exposure, drift governance, audit history — and stays silent on the agent-authoring and Neo4j-mapping work its 'When NOT to Use' section routes to other skills. <br>
- Reliability: Whether the skill reaches the documented API consistently across repeat runs, including checking a store capability before relying on it and carrying the EXPERIMENTAL caveat on metamodel/governance, scoped reads, evidence and audit history. <br>
- Efficiency: Whether the task is resolved through the Step 1-11 sequence and the reference files without unnecessary steps or context overhead. <br>

Underlying evaluation signals used in this run: <br>
- `expected_output`: Per-case description of the modules, pipeline calls or configuration the answer should produce. <br>
- `assertions`: Per-case checks naming the exact identifiers and prefixes the answer must use and the invented or deprecated ones it must avoid. <br>
- `should_trigger`: Routing check run in both directions — 10 cases expect the skill to activate and 2 expect it to stay silent. <br>



## Skill Version(s): <br>
0.5.0 (source: frontmatter) <br>


