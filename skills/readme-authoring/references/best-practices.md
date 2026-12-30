# README Best-Practices Catalog

Distilled 2026-12-30 from two sources (raw copies kept at `raw/readme-authoring-docs/` — gitignored, on disk only):

- **makeareadme.com** (Danny Guo) — the canonical section list with rationale, README 101, and the companion-file conventions.
- **matiassingers/awesome-readme** — ~200 annotated real READMEs, plus the essays, templates, and GIF tooling the community recommends.

This file is the reference consulted in step 3 of the skill (draft the structure). Inclusion in a catalog is never an obligation: every section earns its place or gets cut, and the skill's standing exclusions (stale-prone sections, decorative badges, marketing voice) override anything listed here.

## Section catalog (makeareadme.com)

Each entry: what the section carries, when it earns its place, when to cut it.

- **Name** — a self-explaining project name. The README cannot fix a name that hides what the project does. Cut: never — rename instead.
- **Description** — what the project can do *specifically*, with context and a link to any reference a visitor might not know. A features list or background subsection may follow; if there are alternatives, this is where differentiating factors go. Cut: the features list when the description already carries the weight; the differentiators when there are no real alternatives.
- **Badges** — small images conveying live metadata: CI status, version, license (Shields and most services publish embed snippets). Cut: decorative badges, star/fork counts that carry no action, anything that must be hand-updated.
- **Visuals** — screenshots, videos, GIFs of the project in action. For terminal tools, a recorded GIF is the highest-signal visual (see the tooling list below). Cut: visuals that decorate rather than demonstrate; images whose alt text is empty.
- **Installation** — the ecosystem's common install path (pip, npm, Homebrew, NuGet, Yarn), plus explicit steps when the reader may be a novice. Add a **Requirements** subsection when the project only runs in a specific context: language version, OS, manual dependencies. Cut: nothing — but ground every step in a real manifest.
- **Usage** — examples liberally, with expected output shown. Inline the smallest demonstrable example; link to more sophisticated ones when they are too long. Cut: usage that only repeats the install command.
- **Support** — where to get help: issue tracker, chat room, email — any combination. One line. Cut: a support section that just repeats the issue-tracker link GitHub already shows.
- **Roadmap** — future releases, if any. Cut by default in this skill: roadmaps go stale, and a stale roadmap is a false promise. Include only when the roadmap is externally enforced (a public milestone page the README links to, not a list duplicated in the README).
- **Contributing** — whether contributions are open and what the requirements are; explicit getting-started steps (script to run, env vars to set); lint/test commands so contributors do not inadvertently break something. Best carried by a separate `CONTRIBUTING.md` — GitHub links to it automatically from issues and PRs. In the README, keep the one-line pointer.
- **Authors and acknowledgment** — appreciation to contributors. Cut by default: stale-prone, and GitHub's contributors page is more accurate. Include only when attribution is a legal or ethical requirement of the project.
- **License** — how the project is licensed, for open source. One line plus the `LICENSE` file link. Cut: never for a public repo.
- **Project status** — a note at the top when development has slowed or stopped, or when maintainers are being sought; it lets someone choose to fork or volunteer. Cut: the note when development is active — a standing "active" banner is noise.
- **FAQ** — recurring questions. Cut by default: an FAQ in the README is usually a docs-page candidate; keep the README's answer count at zero questions and point at the FAQ page if one exists.

## Patterns observed in curated examples (awesome-readme)

What the ~200 annotated READMEs in matiassingers/awesome-readme actually share, beyond the section list:

- **Banner or logo** at the top — identity, not decoration.
- **GIF demo above the fold** — the recurring pattern in the most-praised examples; it shows the project working at a glance. Terminal-tool GIF tooling: `vhs` (scriptable, beautiful), `ttystudio`, `terminalizer`, `ttygif`; general screen recording: `Gifski`, `ScreenToGif`, `LICEcap`, `ezgif`; `Asciinema` for a scriptable, player-embedded alternative.
- **Table of contents with back-to-top links** — only in READMEs that are genuinely long; the curated list never praises a TOC in a short README. Collapsible sections (`<details>`) beat a long TOC.
- **Architecture diagram** — for projects whose value is structural; alt text describes the content.
- **Comparison table** — when alternatives exist and the differences are real.
- **Contributors block with pictures** — large community projects only; a liability in small ones.
- **Links for further reading** — docs pages, talk videos, related projects; a pointer list, not inlined content.
- **Star history / dynamic stats SVGs** — mostly GitHub *profile* README territory; skip them in project READMEs unless the project's whole pitch is its traction.
- **Tech-stack badges or logo row** — acceptable when each badge links to something real; noise otherwise.

## Companion files and conventions

- **Naming and placement** — `README.md` at the repository top level; uppercase is traditional (GitHub, GitLab, and Bitbucket all surface it there). Markdown is the default format; reStructuredText is common in Python projects.
- **`CONTRIBUTING.md`** — split the contribution guidelines out; GitHub links to it automatically. Issue and pull-request templates (`ISSUE_TEMPLATE/`, `PULL_REQUEST_TEMPLATE.md`) collect the information you actually need and reduce vague reports; both hosts apply them automatically.
- **`CHANGELOG.md`** — a changelog is its own file (Keep a Changelog convention), never a README section. The "What's new" block in a README is the stale-prone cousin of this file.
- **Deeper documentation** — a README is the entry point, not the docs. Wikis (GitHub/GitLab/Bitbucket) and doc-site generators (Docusaurus, MkDocs, GitBook, Read the Docs, Daux.io, Docsify, Slate, ReadMe) carry the durable reference the README points at.
- **License selection** — choosealicense.com helps pick; the `LICENSE` file and the README's one-liner must agree.

## Essays and standards worth reading (pointers, not inlined)

- **Readme Driven Development** — Tom Preston-Werner, 2010: write the README *before* the code; drafting it forces the API and the value proposition to become clear. When a project has no README yet and the API is unsettled, authoring the README first is a design tool.
- **Elegant READMEs** — Yegor Bugayenko, 2019: the counterweight — every line must earn its place; filler, even well-meaning filler, is a defect.
- **Standard Readme** — Richard Litt: a README style specification with a generator; useful when a project wants a uniform shape across repos.
- **readme-best-practices** — jehna: a copy-paste README template; a starting skeleton, not a substitute for grounding.

## Anti-patterns (the skill's detection lists, extended)

- Stale-prone sections duplicated into the README: feature lists, roadmaps, author lists, changelogs, FAQ bodies.
- Decorative badges and stats that must be hand-updated or carry no action.
- Marketing voice: meta-labels about the document's own provenance, negation-then-affirmation punchlines, presentational preambles, sycophantic sign-offs (the full prose-pass list lives in SKILL.md step 5).
- Fabricated or "illustrative" examples presented as real output.
- Commands copied from build files whose behavior was never checked against the expansion rules (quoting and variable-expansion traps — see SKILL.md step 4).
- Inlined detail that belongs in `docs/` — the README points, the docs hold.