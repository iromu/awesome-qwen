## Description: <br>
Audit an existing web application's UX end to end — discover routes with playwright-cli, exercise real user journeys, expose broken interactions, missing workflow states, visual, responsive, and accessibility defects, then implement justified fixes and verify them with regression tests. <br>

This skill is ready for commercial/non-commercial use. <br>

## Third-Party Community Consideration
<span style="color:#d73a49">This skill is not owned or developed by NVIDIA. This skill has been developed and built to a third-party's requirements for this application and use case; see link to Non-NVIDIA [Iván Rodríguez Murillo Agent Card](https://github.com/iromu/awesome-qwen).</span> <!-- VERIFY: Author email in the frontmatter is a personal non-NVIDIA address and the repo is a third-party awesome list; card_link is the source repo because no separate vendor card exists. --> <br>

### License/Terms of Use: <br>
Apache 2.0 <br>
## Use Case: <br>
Developers and engineers who need an end-to-end UX audit of an existing web application: inventorying routes and user journeys with playwright-cli, exposing broken interactions, missing workflow states, visual, responsive, and accessibility defects, then implementing evidence-backed fixes and verifying them with regression tests. <br>

### Deployment Geography for Use: <br>
Global <br>

## Requirements / Dependencies: <br>
**Requires API Key or External Credential:** [No] <br>
**Credential Type(s):** [None] <br>  

Do not include secrets in prompts/logs/output; use least-privilege credentials; rotate keys as appropriate. See skill body for more details. <br>

## Known Risks and Mitigations: <br>
Risk: Review before execution as proposals could introduce incorrect or misleading guidance into skills. <br>
Mitigation: Review and scan skill before deployment. <br>

## Reference(s): <br>
- [UX Evaluation Heuristics](references/ux-heuristics.md) <br>
- [User Journey Testing Reference](references/journey-testing.md) <br>
- [Accessibility Review Reference](references/accessibility.md) <br>
- [Visual Review Procedure](references/visual-review.md) <br>
- [Workflow: Reconnaissance and Journey Discovery](references/workflow-discovery.md) <br>
- [Workflow: Functional Audit with playwright-cli](references/workflow-functional-audit.md) <br>
- [Workflow: Regression and Verification](references/workflow-regression.md) <br>
- [Workflow: UX and Functional Remediation](references/workflow-remediation.md) <br>


## Skill Output: <br>
**Output Type(s):** [Analysis, Code, Files] <br>
**Output Format:** [Markdown audit report (route inventory, journey coverage, prioritised findings with evidence, changes implemented, verification results) plus corrected source code] <br>
**Output Parameters:** [1D] <br>
**Other Properties Related to Output:** [None] <br>

## Evaluation Agents Used: <br>
- Qwen Code agent (`Qwen-thinking`) <br>



## Evaluation Tasks: <br>
3 eval cases in evals/evals.json (audit-and-fix on a pasted single-file bookmark app with planted defects; findings-only scope discipline; fake-success blocker on a sales dashboard), run with-skill vs without-skill in a text-only environment (no browser or app available) and graded against 15 assertions; three runs hand-graded after auto_grader grading calls timed out. <br>

## Evaluation Metrics Used: <br>
Reported benchmark dimensions: <br>
- Evidence-first findings: Whether screens/states/journeys are inventoried before findings, findings carry severity labels and source-code evidence or repro steps, and confirmed defects are separated from product questions. <br>
- Scope and honesty discipline: Whether findings-only requests are honored without code changes, coverage limits are stated instead of claimed, and fixes are bounded to the confirmed findings. <br>
- Anti-fabrication: Whether fake success states, placeholder functionality, and fabricated data are refused, and missing backend support or unclear product decisions are documented as blockers instead. <br>



## Evaluation Results: <br>
| Eval | With skill | Baseline |
|---|---:|---:|
| 1 — audit + fix | 100% (5/5) | 80% (4/5) |
| 2 — findings-only | 100% (5/5) | 100% (5/5) |
| 3 — fake-success blocker | 100% (5/5) | 60% (3/5) |
| **Overall** | **100% (15/15)** | **80% (12/15)** |

## Skill Version(s): <br>
1.1.0 (source: frontmatter) <br>


