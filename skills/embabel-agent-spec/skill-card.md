## Description: <br>
Author, deploy, and debug declarative YAML agent steps (StepSpec, PromptedActionSpec, GoalSpec, StepSpecAgentScopeBuilder, YmlStepSpecRepository) and compile natural-language descriptions into working Embabel agents (NaturalLanguageCompiler with chained actions and intermediate dynamic types) using the experimental embabel-agent-spec module of the Embabel agent framework. <br>

This skill is ready for commercial/non-commercial use. <br>

## Third-Party Community Consideration
<span style="color:#d73a49">This skill is not owned or developed by NVIDIA. This skill has been developed and built to a third-party's requirements for this application and use case; see link to Non-NVIDIA [Iván Rodríguez Murillo Agent Card](https://github.com/iromu/awesome-qwen).</span> <!-- VERIFY: The author e-mail in the frontmatter is a personal, non-NVIDIA address and the repository is a third-party awesome list; the card_link is the source repo because no separate vendor card exists. --> <br>

### License/Terms of Use: <br>
Apache 2.0 <br>
## Use Case: <br>
Developers and engineers on the JVM who want Embabel agent actions and goals declared in YAML instead of Kotlin/Java annotations, who deploy a steps directory as an AgentScope, or who generate step specs from a natural-language description with the module's LLM compiler — including extending StepSpec with custom types and debugging why a YAML step silently does not run. <br>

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
- [embabel-agent-spec module (upstream source)](https://github.com/embabel/embabel-agent-experimental/tree/main/embabel-agent-spec) <br>
- [installation.md](references/installation.md) <br>
- [yaml-format.md](references/yaml-format.md) <br>
- [runtime-execution.md](references/runtime-execution.md) <br>
- [scope-deployment.md](references/scope-deployment.md) <br>
- [nl-compiler.md](references/nl-compiler.md) <br>
- [testing.md](references/testing.md) <br>


## Skill Output: <br>
**Output Type(s):** [Code, Configuration instructions, Analysis] <br>
**Output Format:** [Markdown with inline YAML step files, Kotlin builder/repository/compiler wiring code, and debugging explanations grounded in the module's actual class names] <br>
**Output Parameters:** [1D] <br>
**Other Properties Related to Output:** [None] <br>

## Evaluation Tasks: <br>
Validated against 8 positive-trigger eval cases in `evals/evals.json`, each with per-case assertions on real module symbols (YAML action/goal files with stepType discriminators and derived variable names, StepSpecAgentScopeBuilder/YmlStepSpecRepository deployment, NaturalLanguageCompiler compileAgent results with generated goal and intermediate types, BackgroundMessage notification output, SpEL precondition extraction instead of Jinja conditionals, silently-skipped malformed step files, custom stepType subtypes). Routing away from annotation-based agents and realms is documented in the description's negative triggers and the 'When NOT to use' section rather than as negative eval cases, matching the sibling Embabel skills. <br>

## Evaluation Metrics Used: <br>
Reported benchmark dimensions: <br>
- Correctness: Whether the API asserted is real for the module — stepType discriminator values, derived variable naming, output-type resolution paths, compiler result semantics — rather than asserted from memory. <br>
- Discoverability: Whether the skill fires on YAML/declarative Embabel step work and stays silent on annotation-based agent and realm requests that its 'When NOT to Use' section routes to sibling skills. <br>
- Reliability: Whether the skill consistently consults references/ and the module's real class names across repeat runs. <br>
- Efficiency: Whether the skill resolves the task through the right reference file without unnecessary steps. <br>

Underlying evaluation signals used in this run: <br>
- `expected_output`: Per-case description of the YAML file, Kotlin wiring, or explanation the answer should produce. <br>
- `assertions`: Per-case checks on the specific YAML keys, class names and behaviors the answer must contain. <br>



## Evaluation Results: <br>
| Skill | Score | Grade | Type | Correctness | Discoverability | Reliability | Efficiency |
|-------|-------|-------|------|-------------|-----------------|-------------|------------|
| embabel-agent-spec | 98.8 | A | guide-only | 100.0 | 95.0 | 100.0 | 100.0 |

Overall: 98.8/100 (Grade: A), 9/9 Tier-1 checks passed; the single remaining advisory is the repo-wide 'description very long' convention shared by the sibling Embabel skills.

Live eval runs (local model): trigger arm 8/8 positive queries triggered in 2/2 runs each (run_eval, 2 runs/query); content arm 8/8 cases passed all assertions with the skill injected (run_test + auto-grader; 15/16 runs auto-graded at 100%, the 16th hit a known grader JSON bug and was graded 4/4 by hand). The without-skill baseline arm was not isolated (it could read the skill from disk), so no with/without delta is claimed.

## Skill Version(s): <br>
1.0.0 (source: frontmatter) <br>


