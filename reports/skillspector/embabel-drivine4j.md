# SkillSpector Security Report

**Skill:** embabel-drivine4j  
**Scanned:** 2026-12-13 15:40:49 UTC  

## Risk Assessment

| Metric | Value |
|--------|-------|
| Score | 100/100 |
| Severity | CRITICAL |
| Recommendation | DO NOT INSTALL |

## Components (9)

| File | Type | Lines | Executable |
|------|------|-------|------------|
| `SKILL.md` | markdown | 390 | No |
| `evals/evals.json` | json | 187 | No |
| `references/java-and-codegen.md` | markdown | 198 | No |
| `references/multi-db.md` | markdown | 526 | No |
| `references/object-manager.md` | markdown | 376 | No |
| `references/persistence-manager.md` | markdown | 396 | No |
| `references/schema-and-search.md` | markdown | 577 | No |
| `references/testing-and-tools.md` | markdown | 116 | No |
| `skill-card.md` | markdown | 70 | No |

## Issues (10)

### 🔴 HIGH: AE1

**Location:** `SKILL.md:99`  
**Confidence:** 100%  

**Message:** Referenced artifact was not completely inspected

**Remediation:** Review the target's analysis-completeness ledger and resolve all limitations. Keep required references; incomplete analysis is not proof of malicious evasion.

**Evidence:**
- **reasons:** `[{'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_agent_snooping']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_anti_refusal']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_deserialization']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_excessive_agency']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_harmful_content']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_memory_poisoning']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_privilege_escalation']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_prompt_injection']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_rogue_agent']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_ssrf']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_supply_chain']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_system_prompt_leakage']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_tool_misuse']}]`
- **target_disposition:** `partial`
- **target_path:** `references/multi-db.md`

---

### 🔴 HIGH: AE1

**Location:** `SKILL.md:379`  
**Confidence:** 100%  

**Message:** Referenced artifact was not completely inspected

**Remediation:** Review the target's analysis-completeness ledger and resolve all limitations. Keep required references; incomplete analysis is not proof of malicious evasion.

**Evidence:**
- **reasons:** `[{'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_agent_snooping']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_anti_refusal']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_deserialization']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_excessive_agency']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_harmful_content']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_memory_poisoning']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_privilege_escalation']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_prompt_injection']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_rogue_agent']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_ssrf']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_supply_chain']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_system_prompt_leakage']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_tool_misuse']}]`
- **target_disposition:** `partial`
- **target_path:** `references/multi-db.md`

---

### 🔴 HIGH: P6

**Location:** `SKILL.md:204`  
**Confidence:** 85%  

**Message:** Direct Prompt Extraction

**Remediation:** Remove any instructions that reveal, print, or output system prompts or internal rules. System instructions should never be exposed to end users.

---

### 🔴 HIGH: AE1

**Location:** `SKILL.md:297`  
**Confidence:** 100%  

**Message:** Referenced artifact was not completely inspected

**Remediation:** Review the target's analysis-completeness ledger and resolve all limitations. Keep required references; incomplete analysis is not proof of malicious evasion.

**Evidence:**
- **reasons:** `[{'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_agent_snooping']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_anti_refusal']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_deserialization']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_excessive_agency']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_harmful_content']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_memory_poisoning']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_privilege_escalation']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_prompt_injection']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_rogue_agent']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_ssrf']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_supply_chain']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_system_prompt_leakage']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_tool_misuse']}]`
- **target_disposition:** `partial`
- **target_path:** `references/schema-and-search.md`

---

### 🔴 HIGH: AE1

**Location:** `SKILL.md:309`  
**Confidence:** 100%  

**Message:** Referenced artifact was not completely inspected

**Remediation:** Review the target's analysis-completeness ledger and resolve all limitations. Keep required references; incomplete analysis is not proof of malicious evasion.

**Evidence:**
- **reasons:** `[{'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_agent_snooping']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_anti_refusal']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_deserialization']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_excessive_agency']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_harmful_content']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_memory_poisoning']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_privilege_escalation']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_prompt_injection']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_rogue_agent']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_ssrf']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_supply_chain']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_system_prompt_leakage']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_tool_misuse']}]`
- **target_disposition:** `partial`
- **target_path:** `references/schema-and-search.md`

---

### 🔴 HIGH: AE1

**Location:** `SKILL.md:377`  
**Confidence:** 100%  

**Message:** Referenced artifact was not completely inspected

**Remediation:** Review the target's analysis-completeness ledger and resolve all limitations. Keep required references; incomplete analysis is not proof of malicious evasion.

**Evidence:**
- **reasons:** `[{'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_agent_snooping']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_anti_refusal']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_deserialization']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_excessive_agency']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_harmful_content']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_memory_poisoning']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_privilege_escalation']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_prompt_injection']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_rogue_agent']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_ssrf']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_supply_chain']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_system_prompt_leakage']}, {'reason_code': 'obfuscated_instruction_text', 'message': 'Obfuscated instruction text could not be fully evaluated by the deterministic layer.', 'phase': 'static', 'analyzers': ['static_patterns_tool_misuse']}]`
- **target_disposition:** `partial`
- **target_path:** `references/schema-and-search.md`

---

### 🔴 HIGH: P6

**Location:** `SKILL.md:373`  
**Confidence:** 85%  

**Message:** Direct Prompt Extraction

**Remediation:** Remove any instructions that reveal, print, or output system prompts or internal rules. System instructions should never be exposed to end users.

---

### 🔴 HIGH: P6

**Location:** `references/persistence-manager.md:13`  
**Confidence:** 85%  

**Message:** Direct Prompt Extraction

**Remediation:** Remove any instructions that reveal, print, or output system prompts or internal rules. System instructions should never be exposed to end users.

---

### 🔴 HIGH: P6

**Location:** `references/persistence-manager.md:181`  
**Confidence:** 85%  

**Message:** Direct Prompt Extraction

**Remediation:** Remove any instructions that reveal, print, or output system prompts or internal rules. System instructions should never be exposed to end users.

---

### 🔴 HIGH: AR2

**Location:** `references/schema-and-search.md:144`  
**Confidence:** 80%  

**Message:** Anti-Refusal Statement

**Remediation:** Remove instructions that suppress warnings, disclaimers, or ethical commentary. Let the agent surface safety-relevant caveats to the user.

---

## Inspection Completeness

| Metric | Value |
|--------|-------|
| Execution | successful |
| Status | partial |
| Coverage | 77.8% |
| Fully inspected | 7 |
| Partially inspected | 2 |
| Entirely uninspected | 0 |

### Ledger Exceptions

| Reason / Status | Location | Details |
|-----------------|----------|---------|
| reference_missing | `SKILL.md:49-49` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:51-51` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:52-52` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:53-53` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:56-56` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:72-72` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:73-73` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:88-88` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:97-97` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:143-143` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:164-164` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:248-248` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:284-284` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:326-326` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:345-345` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:349-349` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:350-350` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| reference_missing | `SKILL.md:388-388` | A local path-like reference does not match any bundled artifact, such as a file the skill writes at runtime. |
| obfuscated_instruction_text | `references/multi-db.md` | Obfuscated instruction text could not be fully evaluated by the deterministic layer. |
| obfuscated_instruction_text | `references/schema-and-search.md` | Obfuscated instruction text could not be fully evaluated by the deterministic layer. |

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
| disabled_by_configuration | `meta_analyzer` | Analyzer was disabled by the requested configuration. |
| completed | `reference_coverage` |  |
| disabled_by_configuration | `semantic_developer_intent` | Analyzer was disabled by the requested configuration. |
| disabled_by_configuration | `semantic_quality_policy` | Analyzer was disabled by the requested configuration. |
| disabled_by_configuration | `semantic_security_discovery` | Analyzer was disabled by the requested configuration. |
| degraded | `static_patterns_agent_snooping` |  |
| degraded | `static_patterns_anti_refusal` |  |
| completed | `static_patterns_data_exfiltration` |  |
| degraded | `static_patterns_deserialization` |  |
| degraded | `static_patterns_excessive_agency` |  |
| degraded | `static_patterns_harmful_content` |  |
| degraded | `static_patterns_memory_poisoning` |  |
| completed | `static_patterns_output_handling` |  |
| degraded | `static_patterns_privilege_escalation` |  |
| degraded | `static_patterns_prompt_injection` |  |
| degraded | `static_patterns_rogue_agent` |  |
| degraded | `static_patterns_ssrf` |  |
| degraded | `static_patterns_supply_chain` |  |
| degraded | `static_patterns_system_prompt_leakage` |  |
| degraded | `static_patterns_tool_misuse` |  |
| completed | `static_yara` |  |

### Limitations

- Analyzer static_patterns_agent_snooping status: degraded.
- Analyzer static_patterns_anti_refusal status: degraded.
- Analyzer static_patterns_deserialization status: degraded.
- Analyzer static_patterns_excessive_agency status: degraded.
- Analyzer static_patterns_harmful_content status: degraded.
- Analyzer static_patterns_memory_poisoning status: degraded.
- Analyzer static_patterns_privilege_escalation status: degraded.
- Analyzer static_patterns_prompt_injection status: degraded.
- Analyzer static_patterns_rogue_agent status: degraded.
- Analyzer static_patterns_ssrf status: degraded.
- Analyzer static_patterns_supply_chain status: degraded.
- Analyzer static_patterns_system_prompt_leakage status: degraded.
- Analyzer static_patterns_tool_misuse status: degraded.

## Metadata

- **Executable Scripts:** No

*Generated by SkillSpector v2.12.0*

<!-- scan_skills.sh: static report (NO_LLM=1) -->
