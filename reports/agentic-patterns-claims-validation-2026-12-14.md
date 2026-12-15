# Upstream catalog claims — validation against collected raw documents

**Date:** 2026-12-14
**Scope:** Every concrete, checkable claim in the four upstream governance documents of
[nibzard/awesome-agentic-patterns](https://github.com/nibzard/awesome-agentic-patterns) —
`CONTENT-QUALITY-PLAN.md` (2026-11-23), `research/pattern-catalogue-audit-2026-10-report.md`
(2026-10-12/13), `research/pattern-review-pass-2026-12-report.md` (2026-12-10), `SCHEMA.md` /
`SPECIFICATION.md` — validated against the local raw collections and, where a claim postdates
them, against the upstream's own git record.

**Evidence bases**

| Base | Content | Era |
|---|---|---|
| `raw/agentic-patterns-extra-docs/` | 196 entries = 193 patterns + `TEMPLATE.md` + 1 PNG + `INDEX.md`; claimed ref `388b55dcc8bf` | 2026-09-13 |
| `raw/agentic-patterns-research-docs/` | 240 files = 224 unique upstream `research/` files + 13 local category copies + 3 collection metadata + 2 JSON + 1 BAK | pre-2026-10-12 (no Oct audit report present) |
| `raw/agentic-patterns-core-docs/` | 23 files from `promptadvisers/agentic-design-patterns-docs` — **different upstream**, out of scope for all claims below | — |
| upstream clone @ `6da5b20` | full history; used to adjudicate every claim that postdates the Sept collections | 2026-12-13 |

**Method.** Frontmatter parsed with PyYAML (folded `source: >-` blocks included); the Oct audit
appendix parsed by regex; all temporal claims checked against `git ls-tree`/`git show`/`git log`
at the named commits; churn reconciled by name (added/deleted/renamed per window).

**Verdict tags.** `CONFIRMED` = verified exactly · `CONFIRMED ±n` = within stated tolerance ·
`CAVEAT` = confirmed but with a qualification · `CONTRADICTED` = claim conflicts with evidence ·
`RECONCILED` = raw number differs, methodology difference identified and resolved ·
`UNRESOLVED` = not locally checkable.

---

## 1. Headline result: the pattern-count trajectory reconciles to the digit

Every count the three documents claim is exact at the git commit they name:

| Date | Commit | `patterns/*.md` | Patterns | Document claim | Verdict |
|---|---|---|---|---|---|
| 2026-09-13 | `388b55d` | 194 (193 + TEMPLATE) | **193** | collection INDEX: "194 .md files" | CONFIRMED |
| 2026-10-12/13 | `87538fd` | 204 (203 + TEMPLATE) | **203** | Oct audit: "all 203 patterns" | CONFIRMED |
| 2026-11-23 | `42690fd` | 208 (207 + TEMPLATE) | **207** | plan baseline: "207 (plus TEMPLATE)" | CONFIRMED |
| 2026-11-26 | `2f61272` | 197 (no TEMPLATE) | **197** | plan arithmetic: 207 − 20 + 10 | CONFIRMED |
| 2026-12-10 | `c4d31db` | 200 | **200** | Dec report: "200 patterns at c4d31db" | CONFIRMED |
| 2026-12-13 | `6da5b20` | 199 | **199** | Dec report: "catalogue has 199 patterns" | CONFIRMED |

Churn is fully identified by name for every window:

- **Sep 13 → Oct 12:** +10 (402-first-machine-payments, classify-then-act-for-background-agents,
  design-time-file-partition, evidence-questions-not-verdict-questions, non-generative-judgment-routing,
  one-os-user-per-agent, out-of-process-provider-boundary-replay, precomputed-code-graph-lookup,
  skill-activation-as-precision-recall, tier-auto-apply-by-mechanical-impact). Snapshot ⊂ audit appendix, 0 exceptions.
- **Oct 13 → Nov 23:** +8 / −4 → net +4 → 207. The −4 are exactly the audit's 3 decommissions
  (coding-agent-ci-feedback-loop, curated-file-context-window, economic-value-signaling-multi-agent)
  plus dynamic-code-injection-on-demand-file-fetch (deleted as the merge its verdict's action column prescribed).
  The rename agentfund-crowdfunding → milestone-escrow-agent-funding (#165, 2026-10-14) is net-zero.
- **Nov 26 overhaul (`2f61272`):** deleted exactly 21 files = 10 principles + 10 merge-retirements +
  `patterns/TEMPLATE.md`; added exactly the 10 named P4 patterns. 207 − 20 + 10 = 197.
- **Nov 26 → Dec 10:** +4 (elapsed-time-signals, frozen-evidence-registry,
  harness-problem-report-tool, progressive-document-navigation-and-verification) / −1
  (wfgy-reliability-problem-map) → net +3 → 200.
- **Dec 12:** −1 context-window-anxiety-management (the pilot's `superseded` verdict) → 199.

---

## 2. CONTENT-QUALITY-PLAN.md (2026-11-23)

### 2.1 Baseline snapshot table (measured at `42690fd`, last commit before Nov 23)

| # | Claim | Evidence | Verdict |
|---|---|---|---|
| 1 | 207 patterns + TEMPLATE | 208 .md at `42690fd` | CONFIRMED |
| 2 | Oct audit baseline 14% good / 31% improve / 53% fix / 2% decommission | appendix 29/63/108/3 of 203 = 14.3/31.0/53.2/1.5% | CONFIRMED |
| 3 | 70/207 (34%) from just 14 single sources | top-14 source URLs at `42690fd` cover exactly 70 patterns | CONFIRMED |
| 4 | "11 from one YouTube panel" | `youtube.com/watch?v=bggsoigbt_y` → 11 patterns (also 11 at Sep-13 ref) | CONFIRMED |
| 5 | "11 from one every.to transcript" | 11 at `42690fd` = 10 at Sep-13 + tool-use-steering-via-prompting re-sourced there by audit fix #173 (2026-10-14) | CONFIRMED |
| 6 | @nibzard on 127/207 (61%) | 127/207 = 61.4% (authors field) | CONFIRMED |
| 7 | Ecosystem skew: Anthropic 37%, Claude Code 31%, MCP 22%, OpenAI 20%, Cursor 15% | case-insensitive whole-file mention rates at `42690fd`: 38% / 31% / 22% / 21% / 14% | CONFIRMED ±1 (Claude Code & MCP exact; methodology = file-level mentions) |
| 8 | evidence_grade missing 201/207; maturity 189; domains 185; complexity 179 | at `42690fd`: missing 200 / 189 / 185 / 179 | CONFIRMED ±1 (three exact; evidence_grade off by one) |
| 9 | "7 overlapping status values" | Sep snapshot holds all 7: emerging 102, validated-in-production 34, established 26, best-practice 14, proposed 12, experimental-but-awesome 4, rapidly-improving 1 | CAVEAT — plus a malformed 8th: `cross-agent-lesson-sharing` carries a duplicate `status: published` line under `status: validated-in-production` (duplicate YAML key; flagged by neither the audit nor the plan) |
| 10 | ~230 stale Feb–Mar 2026 research reports | collection holds 224 unique research files; 177/224 carry Feb/Mar-2026 date references (Jan/Jun also appear) | CONFIRMED ± (the "~" is honest; exact purge-time count not locally recoverable) |
| 11 | "2 Packs (1 with a major factual error)" | 7 packs at HEAD; safety-first-stack.mdx now describes the Lethal Trifecta exactly as the plan's fix text says (private data + untrusted content + external communication) | CAVEAT — fixed state verified; the pre-fix error itself not locally observable |
| 12 | "7 follow-up PRs cleaned many patterns/ issues" | 26 PRs (#157–#194) merged Oct 13 → Nov 23; the specific 7 not identifiable | UNRESOLVED |
| 13 | Voice/realtime agents = 0 dedicated patterns | 0 title/slug matches in Sep snapshot; voice-agent-turn-taking-barge-in arrived later via P4 | CONFIRMED |

### 2.2 P0 — credibility fixes

| Claim | Evidence | Verdict |
|---|---|---|
| Deleted 231 stale research files, kept Oct audit report, added research/README.md | HEAD `research/` = exactly 3 files (README + Oct audit + Dec review pass) | collapse CONFIRMED; the "231" exact count UNRESOLVED (collection predates purge, holds 224) |
| Deleted `patterns/TEMPLATE.md`, unified on root TEMPLATE | root TEMPLATE.md exists at HEAD; patterns/TEMPLATE.md absent; `2f61272` deletion list includes it | CONFIRMED |
| "All 7 files mentioning clawdbot" | exactly 7 files mention clawdbot in Sep snapshot (audit Cluster A: 5 confirmed + 2 likely) | CONFIRMED |
| Fixed broken `related:` slugs in output-verification-loop.md and tracker-as-desired-state-reconciliation.md | both files carry broken related edges in the snapshot (→ `reflection-loop`; → `board-mediated-async-inter-agent-coordination`, neither a file); snapshot-wide only 4 broken edges in 3 files — the third is markdown-polis-coordination, independently flagged by the audit | CONFIRMED |
| "Normalized all 11 quoted `status:` strings" | 10 quoted-status files at Sep-13 + one-os-user-per-agent (quoted `"validated-in-production"` at `87538fd`) = 11 at audit time | CONFIRMED — and see §5.1: the audit's own "9" is the wrong number |
| SCHEMA.md Reflexion/Self-Refine citation fix | HEAD SCHEMA.md cites both 2303.11366 (Reflexion) and 2303.17651 (Self-Refine); snapshot reflection.md still carries the mislabel the audit flagged | CONFIRMED |

### 2.3 P1 — pruning and dedup

| Claim | Evidence | Verdict |
|---|---|---|
| P1.1: 10 named non-patterns moved to principles/ | `2f61272` deletion list contains all 10 names; HEAD principles/ = 10 + README; 9/10 present in Sep snapshot (shared-core-native-shells entered Oct 13–Nov 23, moved before aging) | CONFIRMED |
| P1.2: 9 clusters, 10 retired files, 9 canonical targets | all 10 retired names in the git deletion list; all 9 canonical files exist; 9/10 retired present in Sep snapshot (approval-bound-transactional-write entered Oct 13–Nov 23) | CONFIRMED |
| P1.3: 4 miscategorizations | snapshot categories match the plan's "from" values for all 4 files exactly (egress-lockdown: Tool Use & Environment; isolated-vm-per-rl-rollout: Security & Safety; code-then-execute: Tool Use & Environment; external-credential-sync: Security & Safety) | CONFIRMED |

### 2.4 P2 — taxonomy and depth

| Claim | Evidence | Verdict |
|---|---|---|
| 187 patterns migrated to 4 tiers (51/86/34/16) | arithmetic exact: 207 − 20 + 10 = 197, minus 10 P4 = 187 pre-P4; status counts at c4d31db (54/89/41/16) reconcile as 51/86/34/16 + P4's 7 production + 3 emerging + 3 net proposed additions | CONFIRMED |
| 18 bloated files (>220 lines) trimmed; per-file pre-trim line counts given | 17/18 ≥ 220 lines in Sep snapshot, counts within ±13 of the plan's numbers (Sept→Nov drift); graph-of-thoughts was 218 at Sep-13, grown to 231 by the measurement commit | CONFIRMED (bloat predates the trim) |
| 7 thin stubs (<55 lines) fleshed out | 6/7 in Sep snapshot at 45–54 lines; milestone-escrow-agent-funding = agentfund-crowdfunding renamed #165 (2026-10-14) — exactly the rename the audit's Cluster E recommended | CONFIRMED |
| "Fixed all 4 bogus evidence_grade values"; "resolved all 13 heading-order warnings" | not specified in the plan; validator not reproducible locally | UNRESOLVED |

### 2.5 P3/P4/P5 — synthesis, gaps, gates

| Claim | Evidence | Verdict |
|---|---|---|
| Decision Explorer rebuilt around 4 failure-mode questions | decision-questions.json has exactly 4: failure-mode, trust-boundary, horizon, domain | CAVEAT — plan text says "execution shape"; implementation id is "horizon" |
| 7 flagship Pattern Packs | all 7 named .mdx files present at HEAD | CONFIRMED |
| 4 comparative guides + 2 contributor docs reordered | 4 named guides present; help.mdx + migration-to-git-labels.mdx present; pattern-selection.mdx = the baseline's "1 reader Guide" | CONFIRMED |
| 227 curated related edges across 47 previously-unlinked foundational/production | needs upstream graph tooling; 57 foundational/production at c4d31db is consistent in magnitude | UNRESOLVED |
| 10 strategic-gap P4 patterns (names, statuses, categories) | `2f61272` added exactly the 10 named files; status reconciliation in §2.4 confirms 7 production + 3 emerging | CONFIRMED |
| CI gates: validate-patterns.ts, audit-citations.ts, pattern_similarity_checker.py, citation-audit.yml, ci.yml | all present at HEAD | CONFIRMED |

---

## 3. October 2026 audit report

| Claim | Evidence | Verdict |
|---|---|---|
| "All 203 patterns", run 2026-10-12/13 | `87538fd` (last commit ≤ Oct 13): 203 patterns + TEMPLATE | CONFIRMED |
| Appendix internal consistency | parsed 203 rows; verdicts 29/63/108/3, sources 134/38/18/13, currency 153/43/7 — every table matches the headline tables exactly | CONFIRMED |
| "Totals: 49 agents, 1,321 tool calls" vs method "Fanned out 44 review agents" | internal tension; 44 vs 49 unexplained in the text (plausibly 44 batch reviewers + 5 verifiers, but not stated); tool-call total has no local record | CONTRADICTED (internal) / UNRESOLVED (1,321) |
| Adversarial verifier "kept 3 of 5 and downgraded 2" | 3 decommissions + 2 named downgrades (dynamic-code-injection → fix, patch-steering → improve), both present in appendix at the stated verdicts | CONFIRMED |
| 3 decommissioned patterns | all 3 exist in Sep snapshot; all 3 deleted Oct 13 → Nov 23 (executed before the plan was written) | CONFIRMED |
| Cluster A: clawdbot rename, 5 confirmed + 2 likely | exactly 7 clawdbot-mentioning files in snapshot | CONFIRMED |
| Cluster E: "9 files have quoted status values" | the report's own list names **11**; evidence confirms 11 at audit time (10 in Sep snapshot + one-os-user-per-agent, quoted at `87538fd`) | CONTRADICTED — the "9" is wrong; the list and the plan's "11" are right |
| Cluster E debris: cross-agent-lesson-sharing missing `## References`; parallel-tool-execution source trailing junk; agentfund-crowdfunding title/content mismatch; markdown-polis dangling related slugs | all four verified in Sep snapshot (the junk is a YAML-stripped inline comment `# Assumes this page details the pattern` — raw grep required) | CONFIRMED ×4 |
| Good list (29 patterns) | 29 unique names (a 30th backtick hit is a duplicate mention in the appendix note); 9 of them are Sep→Oct additions, consistent with §1 | CONFIRMED |
| Merge-candidate pairs | the pairs that became plan clusters 1–2 are named; other audit candidates (structured-output pair, deterministic pair) were not merged in P1.2 — scope choice, not contradiction | CONFIRMED (as precursor) |

---

## 4. December 2026 review-pass report

| Claim | Evidence | Verdict |
|---|---|---|
| "200 patterns at commit c4d31db" | c4d31db: exactly 200 .md | CONFIRMED |
| Table 1 status split: emerging 89 / proposed 54 / production 41 / foundational 16 | exact at c4d31db (all four) | CONFIRMED |
| Table 1 updated_at buckets: 2026-10 → 131; 2026-11/12 → 45; before 2026-10 → 24 | exact at c4d31db (all three; sum 200) | CONFIRMED |
| Table 1 reference-year rows: newest 2026 → 54; 2025-or-older → 81; none → 65 | internally consistent (54+81+65=200); needs their reference-dating tooling to reproduce | RECONCILED (internally) / UNRESOLVED (empirically) |
| "Primary source on arXiv: 27" | exact at c4d31db (source field contains arxiv.org) | CONFIRMED |
| "88 of the 200 added before December 2025" | naive git count = 90; the delta is fully explained by two resurrected files (agent-powered-codebase-qa-onboarding, ai-assisted-code-review-verification: added 2025-06-17, re-added 2026-01-05). Counting current incarnations: 88, month split 16/30/9/4/11/18 — exact match to the report's split | RECONCILED |
| "56 added before 2026 and no reference from 2026" | needs their reference-year tooling (naive "no 2026 string" proxy invalid — `updated_at` carries 2026); internally consistent (56 ≤ 88) | UNRESOLVED (consistent) |
| Waves 15+48+70+67; pilot verdicts 5/7/1/1/1/0; wave-2 verdicts 11/22/2/0/0/13 | all sums exact (200, 15, 48) | CONFIRMED (arithmetic) |
| "Retired 1 pattern … catalogue has 199" | context-window-anxiety-management: present in Sep snapshot, absent at HEAD; 199 at 6da5b20 | CONFIRMED |
| "Changed text of 54 pattern files"; "62 have a review record and 137 have none" | 62+137=199 ✓; 15 pilot + 48 wave-2 − 1 retired-with-record = 62 ✓ | CONFIRMED (arithmetic) |
| "Overhaul deleted 5 of the 43 stale" | stale ∩ overhaul deletions = exactly 5 (ai-web-search-agent-loop, code-first-tool-interface-pattern, cross-protocol-agent-discovery, spec-as-test-feedback-loop, tool-search-lazy-loading); git ground truth: 20 pattern deletions in `2f61272`, exactly 5 stale | CONFIRMED (double method) |
| vercel.json "110 entries" (22 retired pages × 5 forms); REDIRECTS.md | 110 redirect entries at HEAD; REDIRECTS.md present | CONFIRMED |
| "21 retired pages" of November redirects | git shows 20 pattern deletions + TEMPLATE in the overhaul — 21 if the TEMPLATE page counted; minor, not fully resolvable locally | CAVEAT |
| "169 links, 142 distinct, 141×200 + 1×403"; "168 exact-text checks on 117 pages"; "250 quotes on 135 pages (+22 on 16 without saved copy)" | arithmetic internally consistent; the saved pages are not in any local collection | UNRESOLVED (empirical) / CONFIRMED (arithmetic) |
| self-rewriting-meta-prompt-loop arXiv 2303.05125 mis-citation | HEAD file no longer cites it — the Dec-12 decision step edited it directly, ahead of wave 3, as the report says | CONFIRMED |

---

## 5. Discrepancies and tensions found

1. **Oct audit §Cluster E: "9 files have quoted `status` values" is wrong.** Its own list names 11,
   and the record confirms 11 at audit time (10 in the Sep snapshot + one-os-user-per-agent, whose
   quoted `"validated-in-production"` is verifiable at `87538fd`). The plan's "all 11 quoted status
   strings" is the correct number.
2. **Oct audit: 44 vs 49 agents.** Method says "Fanned out 44 review agents"; totals say "49 agents".
   Unexplained in the text.
3. **Plan baseline: evidence_grade "missing in 201/207"** — actual 200 missing at the baseline commit
   (7 present, not 6). The other three schema rows are exact.
4. **Malformed duplicate status key.** `cross-agent-lesson-sharing` carries both
   `status: validated-in-production` and `status: published` — an off-scale 8th value and a duplicate
   YAML key. Neither the audit (which flagged this file for a missing References section) nor the plan
   mentions it.
5. **Plan P3.1 wording vs implementation:** "execution shape" question vs the shipped id `horizon`.
6. **Dec report "21 retired pages" (November)** vs 20 pattern deletions + TEMPLATE in the overhaul commit.
7. **Dec report "88" vs naive git "90"** — resolved: two files deleted-and-re-added between 2025-06 and
   2026-01; the report counts current incarnations. Not an error, but the methodology is unstated.

## 6. Collection-quality findings (about the local raw documents)

1. **`388b55dcc8bf…` is a commit sha, not a tree sha.** The extra-docs INDEX.md labels it "tree sha
   (fetched via git trees API)". `git cat-file -t` says `commit`. The ref itself is genuine and its
   `patterns/` inventory matches the INDEX exactly (194 .md); only the label is wrong.
2. **The extra-docs snapshot body text is mixed-era.** Against the claimed ref: 68/193 files
   byte-identical, **124/193 stale body text** (frontmatter in sync), **1 stale `source` field**
   (budget-aware-model-routing-with-hard-cost-caps: snapshot = martinfowler.com/articles/llm.html,
   ref = arxiv.org/abs/2305.05176). The INDEX disclosed that 171 files came from "an earlier session
   at an older, unrecorded ref" and set an "upstream HEAD wins" rule — the rule was evidently not
   applied to body text. Frontmatter-derived counts (authors, sources, categories) are trustworthy;
   body-text quotes from this collection are not.
3. **research-docs metadata is internally stale.** README.md says "Master index of all 99 collected
   files" (the June-2026 DISTILLATION batch); INDEX.md lists 224 and the directory holds 224 unique
   files (+13 local category copies of them). The collection contains **no** Oct audit report — it
   predates 2026-10-12 — so it evidences the pre-purge corpus but not the purge's "kept" file.
4. **core-docs is out of scope.** All 23 files come from `promptadvisers/agentic-design-patterns-docs`
   (MIT), a different upstream; none of the nibzard claims touch it.

## 7. Unresolved (not locally checkable)

- Oct audit process metrics: "49 agents, 1,321 tool calls, 0 failures".
- Plan: "7 follow-up PRs" (26 candidates in window); "4 bogus evidence_grade values"; "13 heading-order
  warnings"; "227 curated related edges / 47 previously unlinked".
- Dec report: empirical link/quote checks (169/142, 168/117, 250/135) — arithmetic consistent, saved
  pages absent locally; "56 no-2026-reference" and the reference-year rows (54/81/65) — tooling-dependent.
- Exact purge-time research count ("231 deleted"): collection holds 224 pre-purge; "~230" is honest but
  the precise number is not recoverable locally.

---

*Validation run 2026-12-14. Raw collections are gitignored and on-disk only; the upstream clone used
for adjudication was re-fetched at `6da5b20` (full history, `truncated: false` trees).*