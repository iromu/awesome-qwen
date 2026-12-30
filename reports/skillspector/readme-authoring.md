# SkillSpector Security Report

**Skill:** readme-authoring  
**Scanned:** 2026-12-30 15:22:34 UTC  

## Risk Assessment

| Metric | Value |
|--------|-------|
| Score | 0/100 |
| Severity | LOW |
| Recommendation | CAUTION |

## Components (20)

| File | Type | Lines | Executable |
|------|------|-------|------------|
| `SKILL.md` | markdown | 139 | No |
| `evals/evals.json` | json | 54 | No |
| `evals/results/run-2026-12-30/eval-1/eval_metadata.json` | json | 14 | No |
| `evals/results/run-2026-12-30/eval-1/with_skill/grading.json` | json | 49 | No |
| `evals/results/run-2026-12-30/eval-1/with_skill/outputs/output.md` | markdown | 50 | No |
| `evals/results/run-2026-12-30/eval-1/with_skill/transcript.md` | markdown | 219 | No |
| `evals/results/run-2026-12-30/eval-1/without_skill/outputs/output.md` | markdown | 27 | No |
| `evals/results/run-2026-12-30/eval-1/without_skill/transcript.md` | markdown | 91 | No |
| `evals/results/run-2026-12-30/eval-2/eval_metadata.json` | json | 13 | No |
| `evals/results/run-2026-12-30/eval-2/with_skill/grading.json` | json | 44 | No |
| `evals/results/run-2026-12-30/eval-2/with_skill/outputs/output.md` | markdown | 69 | No |
| `evals/results/run-2026-12-30/eval-2/with_skill/transcript.md` | markdown | 242 | No |
| `evals/results/run-2026-12-30/eval-2/without_skill/outputs/output.md` | markdown | 60 | No |
| `evals/results/run-2026-12-30/eval-2/without_skill/transcript.md` | markdown | 128 | No |
| `evals/results/run-2026-12-30/eval-3/eval_metadata.json` | json | 13 | No |
| `evals/results/run-2026-12-30/eval-3/with_skill/outputs/output.md` | markdown | 48 | No |
| `evals/results/run-2026-12-30/eval-3/with_skill/transcript.md` | markdown | 223 | No |
| `evals/results/run-2026-12-30/eval-3/without_skill/outputs/output.md` | markdown | 63 | No |
| `evals/results/run-2026-12-30/eval-3/without_skill/transcript.md` | markdown | 133 | No |
| `skill-card.md` | markdown | 41 | No |

## Issues (0)

No security issues detected.

## Inspection Completeness

| Metric | Value |
|--------|-------|
| Execution | successful |
| Status | partial |
| Coverage | 80.0% |
| Fully inspected | 16 |
| Partially inspected | 4 |
| Entirely uninspected | 0 |

### Ledger Exceptions

| Reason / Status | Location | Details |
|-----------------|----------|---------|
| reference_missing | `SKILL.md:28-28` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:35-35` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:43-43` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:83-83` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:117-117` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| static_parse_limit | `evals/evals.json` | A security-relevant expression exceeded a bounded static parser's span limit. |
| static_parse_limit | `evals/results/run-2026-12-30/eval-2/with_skill/transcript.md` | A security-relevant expression exceeded a bounded static parser's span limit. |
| static_parse_limit | `evals/results/run-2026-12-30/eval-3/eval_metadata.json` | A security-relevant expression exceeded a bounded static parser's span limit. |
| static_parse_limit | `evals/results/run-2026-12-30/eval-3/with_skill/transcript.md` | A security-relevant expression exceeded a bounded static parser's span limit. |

### Analyzer Statuses

| Reason / Status | Location | Details |
|-----------------|----------|---------|
| completed | `artifact_integrity` |  |
| no_applicable_files | `behavioral_ast` | No files matched this analyzer's applicability contract. |
| no_applicable_files | `behavioral_taint_tracking` | No files matched this analyzer's applicability contract. |
| no_applicable_files | `bundled_execution_surface` | No files matched this analyzer's applicability contract. |
| no_applicable_files | `mcp_least_privilege` | No files matched this analyzer's applicability contract. |
| completed | `mcp_rug_pull` |  |
| completed | `mcp_tool_poisoning` |  |
| no_applicable_files | `meta_analyzer` | No files matched this analyzer's applicability contract. |
| disabled_by_configuration | `semantic_developer_intent` | Analyzer was disabled by the requested configuration. |
| disabled_by_configuration | `semantic_quality_policy` | Analyzer was disabled by the requested configuration. |
| disabled_by_configuration | `semantic_security_discovery` | Analyzer was disabled by the requested configuration. |
| completed | `static_patterns_agent_snooping` |  |
| completed | `static_patterns_anti_refusal` |  |
| completed | `static_patterns_data_exfiltration` |  |
| completed | `static_patterns_deserialization` |  |
| completed | `static_patterns_excessive_agency` |  |
| completed | `static_patterns_harmful_content` |  |
| completed | `static_patterns_memory_poisoning` |  |
| completed | `static_patterns_output_handling` |  |
| completed | `static_patterns_privilege_escalation` |  |
| completed | `static_patterns_prompt_injection` |  |
| completed | `static_patterns_rogue_agent` |  |
| completed | `static_patterns_ssrf` |  |
| completed | `static_patterns_supply_chain` |  |
| completed | `static_patterns_system_prompt_leakage` |  |
| degraded | `static_patterns_tool_misuse` |  |
| completed | `static_yara` |  |

### Limitations

- Analyzer static_patterns_tool_misuse status: degraded.

## Metadata

- **Executable Scripts:** No

*Generated by SkillSpector v2.12.0*

<!-- scan_skills.sh: static report (NO_LLM=1) -->
