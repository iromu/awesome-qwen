---
description: Size and format rules for SKILL.md files, matching what a SkillEvaluator-style validator (NVIDIA/SkillEvaluator Tier 1) enforces — frontmatter schema, 500-line and 5000-token budgets, required and recommended headings, directory and references/ layout, semver labels. Use when authoring or editing any SKILL.md, or when a skill validation report lists quality findings.
paths:
  - "**/SKILL.md"
---

# SKILL.md Format

The numbers below are the thresholds a SkillEvaluator-style validator applies (its `constants.py` and
schema/quality/version validators), not taste: **HIGH** fails the run, **MEDIUM** is a reported
finding, **-N** is a deduction from a 0-100 quality score weighted Correctness 35 / Discoverability 25
/ Reliability 25 / Efficiency 15. Re-check that source after a validator upgrade before editing here.

## Size

- **Under 500 lines** — over it is a MEDIUM `line_count` finding.
- **Under ~5,000 tokens.** The scorer estimates `len(whole_file) // 4`, so the real wall is about
  **20,000 characters including frontmatter**; crossing it costs 15 points at error severity. Dense
  code samples reach that wall well before 500 lines, so watch character count on large skills.
- When either budget is at risk, move detail to `references/*.md` and leave a one-line pointer.

## Frontmatter

```yaml
---
name: my-skill                    # required; ^[a-z][a-z0-9]*(-[a-z0-9]+)*$; <=64 chars; no "--",
                                  # no trailing "-", no "anthropic"/"claude" segment, no XML tags,
                                  # and it MUST equal the directory name            -> else HIGH
description: >-
  Converts X to Y. Use when the user asks to migrate X or fix X drift.
  Do NOT use for non-X sources.   # required; 1-1024 chars; no XML tags        -> else HIGH
license: MIT                      # optional SPDX id; copyleft id is HIGH, an id outside the
                                  # allowlist is MEDIUM in strict mode
compatibility: "needs python 3.11+"   # optional; max 500 chars                -> else HIGH
allowed-tools: "read_file grep"   # optional; space-separated tool names
metadata:
  author: "Name <name@example.com>"  # this shape, or HIGH author_missing
  version: 1.0.0                     # strict x.y.z semver — see Version below
  category: migration                # optional extras: languages, frameworks, domain
  tags: [x, y, migration]            # 1-5 tags; missing costs 5
---
```

`alwaysApply`, `always_apply` and `globs` are rule fields and are **forbidden** here (HIGH). Any other
field belongs under `metadata:`, not at the top level — the schema allows extras silently, so a stray
key passes validation and still breaks tooling that reads the standard fields.

## Body

- `# Title` after the frontmatter — **required** (HIGH).
- `## Instructions` (or `## Usage`) and `## Examples` — recommended; each missing one is a MEDIUM
  finding, and they anchor the clarity heuristics.
- Write instructions as **imperative list items** ("Run …", "Set …"). Prose paragraphs cost 15 points
  for no action verbs and 5 more for not being a `-`/`1.` list.
- Worth 5-10 points each: mention error handling somewhere in the body (-10 if never), plus
  `## Prerequisites` or `## Requirements`, `## Limitations`, and `## Troubleshooting` /
  `## Common Issues` / `## FAQ`.
- A skill with no scripts, package, or `assets/` is scored guide-only and needs **20+ non-empty lines**
  (the whole file counts, frontmatter included) — under that costs 15 points.

## Description quality (25% of the score)

- Include a trigger phrase — *use*, *when*, *for*, *helps* (-10 if none appear).
- Third person: `you`, `your`, `my`, `we can`, `I will` cost 15. Write "Validates YAML", not "You can
  use this to validate YAML".
- Never vague: `something`, `things`, `stuff`, `various`, `general` cost 15.
- Under 20 chars costs 20; over 200 costs only **5**, so a several-hundred-character description that
  front-loads trigger keywords is a cheap trade — do not trim triggers to please the scorer.
- Past 100 chars with generic nouns (`data`, `files`, `manage`, `process`, `handle`) it needs a negative
  boundary ("Do NOT use for …", "instead use") or costs 5 for over-triggering risk.

## Layout

- Recognised subdirectories: `agents/`, `references/`, `scripts/`, `assets/`, `evals/`, `tests/`,
  `tools/`, `config/`. Other root files draw a LOW advisory — fold them in rather than argue.
- `references/` is **`.md` only** (-5 for `.py`/`.json`/`.csv`/`.yaml`; code goes in `scripts/`, data
  in `assets/`), with descriptive stems: numeric (`doc2.md`), vague (`misc.md`, `data.md`) or under 4
  characters costs 5.
- Keep references **one level from SKILL.md** — a reference that links another local `.md` (other than
  `../SKILL.md`) costs 10. Do not link `README.md` from SKILL.md (-5); it pulls human docs into the
  agent's context.
- General skills live at `skills/<name>/SKILL.md`; wrong depth is a MEDIUM `folder_hierarchy` finding.
- Script-based skills (a `scripts/` or `tools/` dir with `.py`/`.sh`) owe a `## Available Scripts`
  section or `| Script |` table (-10 without), and per script: functions not flat code, nesting ≤6, a
  shebang, input validation, named constants, and `try`/`except` or raises.

## Version

`metadata.version` must be strict `x.y.z` ASCII semver — `1.0`, `v1.0.0`, `2026.11`, `1.0.0-beta.1` are
all HIGH — and must increase over any previously released label. The scorer separately suggests a
*top-level* `version` (-5 when absent); ignore that too, keeping one semver-checked field is the right
trade and the deduction is expected noise, not a defect.

## Silent deductions

Windows paths (`scripts\foo.py`) -10 · fewer than 70% of non-empty lines unique -10 · corporate filler
(`utilize`, `facilitate`, `leverage`, `paradigm`) -5 · XML-looking text in any frontmatter field -15,
since it reads as prompt injection, as does text hiding zero-width or bidi characters.

Run the static gate on a skill directory with `skillevaluator tier1 <path> --no-llm` (drop `--no-llm`
to add the rubric); reports land under `-o` (default `reports/`). The floor is `--min-score 70`: below
it the quality check fails the run. Grades read A ≥ 90, B ≥ 80, C ≥ 70.
