# Awesome Qwen

> A curated collection of extensions, skills, agents, and workflows for [Qwen Code](https://github.com/QwenLM/Qwen).

[![Awesome](https://awesome.re/badge.svg)](https://awesome.re)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

---

## What is this?

**Awesome Qwen** is a curated catalogue of battle-tested building blocks for [Qwen Code](https://github.com/QwenLM/Qwen) — the open-source, code-capable AI coding assistant. Each entry is a ready-to-use component you can drop into your Qwen Code workspace to extend its capabilities.

Think of it as a pre-vetted toolbox so you don't have to reinvent the wheel every time you need a code reviewer, a testing agent, or a RabbitMQ TypeScript skill.

## Quick Start

1. **Browse** the categories below to find what you need.
2. **Copy** the relevant directory (`skills/<name>/`, `agents/<name>.agent.md`, etc.) into your own Qwen Code project.
3. **Reference** it in your Qwen Code config or conversation to activate it.

No build step, no dependencies — just markdown files Qwen Code auto-discovers.

## Contents

| Category | Description | Count |
|----------|-------------|-------|
| [Agents](#agents) | Specialized AI personas with specific tool access and expertise | 4 |
| [Rules](#rules) | Coding standards applied automatically by file pattern | 6 |
| [Skills](#skills) | Self-contained capabilities for specific tasks | 32 |
| [Hooks](#hooks) | Automated actions triggered during Qwen Code sessions | 3 |
| [Workflows](#workflows) | Reusable automation sequences (coming soon) | 0 |
| [Cookbook](#cookbook) | Language-specific recipes and examples (coming soon) | 0 |

---

## Agents

Specialized AI personas with specific expertise, tool access, and behavior profiles.

| Agent | Description | Recommended Model |
|-------|-------------|-------------------|
| [Test Architect](agents/test-architect.agent.md) | Comprehensive testing specialist — unit, integration, E2E, TDD, and test strategy | `qwen-plus` |
| [DevOps Engineer](agents/devops-engineer.agent.md) | Infrastructure, CI/CD pipelines, containerization, cloud deployment, and monitoring | `qwen-plus` |
| [Debugging Expert](agents/debugging-expert.agent.md) | Root-cause analysis, stack trace diagnosis, regression bisection, and error reproduction | `qwen-max` |
| [Code Reviewer](agents/code-reviewer.agent.md) | Expert code review — security, performance, code quality, and best practices | `qwen-max` |

## Rules

Automated coding standards and guidelines applied by file pattern.

Install a rule by copying it into `.qwen/rules/` (project) or `~/.qwen/rules/` (global) — see
[rules/README.md](rules/README.md) for one-line `curl` commands and how to load a single file from
any git repo.

| Rule | Applies To | Description |
|------|------------|-------------|
| [TypeScript Best Practices](rules/typescript-best-practices.md) | `**/*.ts` | Strict mode, no-explicit-any avoidance, proper type inference |
| [React Best Practices](rules/react-best-practices.md) | `**/*.{jsx,tsx}` | Functional components, hooks usage, performance optimization |
| [Python Conventions](rules/python-conventions.md) | `**/*.py` | PEP 8, type hints, modern Python patterns |
| [Java Best Practices](rules/java-best-practices.md) | `**/*.java` | Spring idiom, withers over builders, immutability, modern Java (`var`, records, switch expressions, text blocks), placeholder logging, `@Nested` + Mockito tests |
| [Kotlin Best Practices](rules/kotlin-best-practices.md) | `**/*.{kt,kts}` | Kotlin coding conventions, Java-callable APIs (`@JvmOverloads`, `@JvmStatic`, no extension-only API), withers over builders, placeholder logging, `@Nested` + mockk tests |
| [Jinja Best Practices](rules/jinja-best-practices.md) | `**/*.{jinja,jinja2,j2}` | Autoescaping/XSS safety, header + block comments, whitespace control, reuse via extends/include/macro, minimal logic |
| [Jinja for LLM Prompts](rules/jinja-llm-prompts.md) | `**/prompts/**`, `**/*prompt*.{j2,jinja,jinja2}` | Autoescape OFF, StrictUndefined, deterministic bytes for prompt caching, fencing untrusted content, snapshot tests |
| [SKILL.md Format](rules/skill-md-format.md) | `**/SKILL.md` | SkillEvaluator-conformant frontmatter schema, 500-line / 5000-token budgets, required and recommended headings, directory and `references/` layout, semver labels, script lint |

## Skills

Self-contained capabilities bundling instructions, references, templates, and scripts.

| Skill | Description | Tags |
|-------|-------------|------|
| [htmx](skills/htmx) | Build interactive web UIs with htmx v4.0.2 and declarative AJAX — hx-get, hx-post, hx-trigger, hx-swap, hx-boost, real-time updates, CSS transitions, WebSockets, SSE, inline editing, infinite scroll, active search, progress bars, out-of-band swaps, and the 2.x-to-4.x migration | `htmx` `hypermedia` `ajax` `server-side` `no-javascript` |
| [agentic-patterns-core](skills/agentic-patterns-core) | 21 agentic design patterns distilled from production — prompt chaining, routing, parallelization, reflection, tool use, planning, multi-agent collaboration, and more | `agentic` `patterns` `architecture` |
| [agentic-patterns-extra](skills/agentic-patterns-extra) | 209 agentic AI patterns and principles across 8 categories — context management, multi-agent coordination, reliability, security, feedback loops, and learning | `agentic` `patterns` `catalogue` |
| [agentic-patterns-research](skills/agentic-patterns-research) | Research-backed techniques and production-proven architectures for reliable, safe, and cost-effective agents | `agentic` `research` `best-practices` |
| [ai-meta-comment-review](skills/ai-meta-comment-review) | Proofread AI-generated text for conversational meta-comments — first-person AI voice, references to the user's prompt, and presentational phrases that don't belong in standalone documentation; returns a categorized report or a cleaned rewrite | `meta-comments` `proofreading` `ai-generated-text` `documentation` `review` |
| [api-design](skills/api-design) | Design RESTful APIs following OpenAPI 3.0 conventions with proper resource naming, versioning, and error handling | `api` `rest` `openapi` |
| [code-review](skills/code-review) | Iterative review–critique–fix loop over real git changes — uncommitted work, a feature branch versus the default branch, or any commit range, PR, or file set; read-only reviewer and critic subagents plus surgical fixers until consensus | `code-review` `git` `diff` `subagents` `quality` `pre-merge` |
| [database-migration](skills/database-migration) | Create database migrations, write rollback scripts, and perform zero-downtime schema changes across PostgreSQL, MySQL, and SQLite | `database` `migration` `sql` `schema` |
| [docker-containerize](skills/docker-containerize) | Dockerize applications with optimized multi-stage builds, security hardening, and best practices | `docker` `containers` `multi-stage` |
| [embabel-agent](skills/embabel-agent) | Build agentic AI applications on the JVM with Embabel v1.5.6 — a Spring-based framework by Rod Johnson for agents mixing LLMs with code and planning algorithms; decision & classification services (Jev, CLEF, System One), durable agent process persistence, MCP over Streamable HTTP, per-provider roles, and 15+ LLM providers | `jvm` `spring` `agents` |
| [embabel-agent-spec](skills/embabel-agent-spec) | Declare Embabel agent actions and goals as YAML step specs (StepSpec, PromptedActionSpec, GoalSpec) deployed via StepSpecAgentScopeBuilder/YmlStepSpecRepository, and compile natural-language descriptions into chained actions with intermediate dynamic types via NaturalLanguageCompiler | `embabel` `yaml` `declarative` `jvm` `codegen` |
| [embabel-chatbot](skills/embabel-chatbot) | Build agentic chatbots with tool-based RAG — `Chatbot`/`ChatSession`, `@Action`-triggered replies, `ToolishRag` grounding, and durable conversations via `embabel-chat-store` | `chatbot` `rag` `jvm` |
| [embabel-dice](skills/embabel-dice) | Build proposition-based knowledge graphs for AI agents — structured, confidence-weighted memory with entity resolution | `knowledge-graph` `memory` `jvm` |
| [embabel-drivine4j](skills/embabel-drivine4j) | Type-safe graph database clients for Drivine4j 11.0.0 — Neo4j, FalkorDB, Amazon Neptune, Memgraph, Oracle, Postgres, SQLite, and the in-process EMBABEL Cypher engine; manual Cypher via PersistenceManager or annotation-driven StatelessGraphObjectManager with vector/full-text/keyset search | `graph` `neo4j` `cypher` `jvm` |
| [embabel-otel](skills/embabel-otel) | Configure OpenTelemetry exporters for Embabel Agent observability — zero-code setup for Langfuse and LangSmith trace export with automatic span enrichment | `opentelemetry` `langfuse` `langsmith` `tracing` |
| [embabel-worlds-realm-spec](skills/embabel-worlds-realm-spec) | Author, extend, or debug Embabel realms — git repos of declarative agent capabilities (types, virtual-join producers, APIs, views, events, agents, apps, skills) declared in a realm.ts the host evaluates directly (or a legacy realm.yml) and installed into a world; spine vs parent-label joins, pushdown, captured realms, and the live-view test loop | `embabel` `realm` `virtual-cypher` `knowledge-graph` `declarative` |
| [git-commit](skills/git-commit) | Automated git commit message generation with conventional commit style | `git` `commits` |
| [git-workflows](skills/git-workflows) | Git branching strategies, commit conventions, and collaboration workflows | `git` `branching` `collaboration` |
| [json-formatting](skills/json-formatting) | Format, pretty-print, minify, validate, transform, and convert JSON data | `json` `formatting` `validation` |
| [maven-version-audit](skills/maven-version-audit) | Audit Maven version currency from harvested evidence — POM coordinate harvest, per-coordinate `maven-metadata.xml` lookups, pinned/in-use/latest columns, behind-vs-current verdicts, lockstep family rules, and regeneration of the dependency-versions doc | `maven` `dependencies` `versions` `audit` |
| [rabbitmq-typescript](skills/rabbitmq-typescript) | Expert RabbitMQ development for TypeScript/Node.js using amqplib v2.4.4 — exchanges, queues, DLX, publisher confirms, connection recovery and frame-size hardening (GHSA-37f9-7m79-6866) | `rabbitmq` `typescript` `messaging` |
| [readme-authoring](skills/readme-authoring) | Write, rewrite, shrink, or audit a repository README.md — the project's front page: three answers for a cold reader in the first screenful, every command grounded in a real build file, and a prose pass that strips AI-essay phrasing | `readme` `documentation` `onboarding` `docs-structure` |
| [security-audit](skills/security-audit) | Scan for CVEs, detect secrets, run SAST, audit OWASP Top 10, and check container/IaC security | `security` `owasp` `scanning` `sast` `secrets` |
| [self-learning](skills/self-learning) | Closed-loop self-learning system — agents create skills from experience, maintain persistent memory, and improve over time | `learning` `memory` `autonomous` |
| [skill-creator](skills/skill-creator) | Create, edit, improve, and evaluate skills — the meta-tool for building Qwen Code skills | `skill-authoring` `eval` |
| [spring-ai-mcp](skills/spring-ai-mcp) | Build Spring AI v2.1.0 MCP (Model Context Protocol) servers and clients with annotations, security, testing, and customizers for stateful, stateless, and 2026-07-28 modern protocol servers | `spring` `mcp` `ai` |
| [unsloth-finetuning](skills/unsloth-finetuning) | Supervised fine-tuning of open LLMs/VLMs with the Unsloth Python library — QLoRA/LoRA/FFT via FastLanguageModel + get_peft_model + SFTTrainer, continued pretraining, vision, embedding, MoE, multi-GPU DDP, packing, 500K context | `llm` `finetuning` `lora` `unsloth` |
| [unsloth-inference](skills/unsloth-inference) | Run, serve, and integrate local models with the Unsloth ecosystem — Desktop/Studio, OpenAI-compatible API, Python SDK, vLLM/SGLang/llama-server/Ollama/LM Studio, `unsloth start` agent wiring, MCP, tool calling | `inference` `serving` `vllm` `unsloth` |
| [unsloth-quantization](skills/unsloth-quantization) | Quantize and export models with Unsloth — GGUF (Dynamic 2.0/3.0, imatrix), FP8, NVFP4, quantization-aware training (QAT), merged 16-bit/4-bit, speculative decoding, ExecuTorch phone deployment | `quantization` `gguf` `qat` `unsloth` |
| [unsloth-rl](skills/unsloth-rl) | Reinforcement learning and preference alignment with Unsloth — GRPO/GSPO/DAPO/Dr.GRPO, DPO/ORPO/KTO, reward function design (RLVR), FP8/long-context/vision RL, training agents with RL | `rl` `grpo` `dpo` `unsloth` |
| [web-ux-audit](skills/web-ux-audit) | Audit and improve an existing web application end to end — discover routes with playwright-cli, exercise user journeys, expose broken interactions, missing workflow states, visual/responsive/accessibility defects, then implement justified fixes and verify with regression tests | `ux` `audit` `playwright` `accessibility` `responsive` |
| [yaml-validator](skills/yaml-validator) | Validate, lint, and fix YAML files — syntax checking, indentation, special characters, and format conversion | `yaml` `validation` |

## Hooks

Automated actions triggered during Qwen Code sessions.

| Hook | Trigger | Description |
|------|---------|-------------|
| [Load Memory on Startup](hooks/load-memory-on-startup) | `SessionStart` | Inject previously saved decisions and context into the new session for seamless continuity |
| [Run Tests After Edits](hooks/run-tests-after-edits) | `PostToolUse` | Automatically run tests after any file is edited to ensure changes don't break the build |
| [Save Decisions on Stop](hooks/save-decisions-on-stop) | `Stop` | Extract and persist decisions made during the session into memory for cross-session continuity |
