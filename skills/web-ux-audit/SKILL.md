---
name: web-ux-audit
description: >-
  Audit an existing web application's UX end to end — discover routes with playwright-cli,
  exercise real user journeys, expose broken interactions, missing workflow states, visual,
  responsive, and accessibility defects, then implement justified fixes and verify them with
  regression tests. Use when the user asks to audit a website or web app, review a running
  frontend for usability, find broken UI flows, check accessibility or responsive behaviour,
  or improve an existing web interface. Do NOT use for building new applications from scratch,
  native mobile or desktop apps, or backend-only work.
license: MIT
metadata:
  author: "Iván Rodríguez Murillo <wantez@gmail.com>"
  version: 1.1.0
  category: frontend
  tags: [ux, audit, playwright, accessibility, responsive]
---

# Web UX Audit & Remediation

## Purpose

Make an existing web application easier to understand and use, functionally complete, visually coherent, accessible, and reliable. Explore the application, gather evidence, fix confirmed defects and justified UX problems, and verify every change — do not stop at recommendations.

## When to Use

- Auditing the UX of an existing website or web application
- Reviewing a running frontend for broken interactions, missing workflow states, or usability friction
- Checking responsive behaviour, visual consistency, or accessibility of web screens
- Improving an existing web interface end to end: find problems, fix them, verify the fixes

## When NOT to Use

- Building a new application or screen from scratch — there is no existing UX to audit
- Native mobile or desktop applications, or other non-web UIs
- Backend-only changes with no user-facing interface
- Production systems where no development or test environment exists to audit safely

## Prerequisites

- A running development or test instance of the application, started the way the project documents.
- `playwright-cli` (or equivalent browser automation) for navigation, interaction, and screenshots.
- Source access to the web frontend: routes, components, styles, API contracts, and existing tests.
- A disposable/test environment; a safe test account and disposable data when authentication or mutations are needed.

## Instructions

Act as a senior UX engineer, product designer, QA engineer, and frontend developer. Follow the phases in order and keep a concise progress record so work can continue across sessions.

### 1. Reconnaissance — read-only

- Inspect the framework, project structure, routing, layouts, design system, API integrations, authentication, and existing tests.
- Inventory all accessible routes and major screens before changing anything.
- Evaluate screens against [references/ux-heuristics.md](references/ux-heuristics.md).

### 2. User journey discovery

- Identify the application's actual entities, user roles, features, and primary/secondary workflows.
- Map how users enter, progress through, complete, cancel, and recover from each workflow.
- Follow [references/workflow-discovery.md](references/workflow-discovery.md) and derive journeys from evidence rather than a generic product model, using [references/journey-testing.md](references/journey-testing.md).
- Record journeys with [assets/journey-matrix.md](assets/journey-matrix.md).
- Do not infer missing business rules; distinguish confirmed defects from decisions requiring product clarification.

### 3. Functional audit

- Drive the browser with `playwright-cli` shell commands: `open`, `goto`, `snapshot` for element refs, `click`/`fill`/`type` to interact, `screenshot`, `console`, `requests`, `resize`, and `tracing-start`/`tracing-stop`.
- Exercise real interactions: navigation, buttons, links, forms, validation, search, filtering, sorting, pagination, CRUD operations, dialogs, uploads/downloads, and browser history where relevant.
- Confirm the resulting state and expected operation behind every control — a control is not verified merely because it can be clicked.
- Inspect console errors and failed network requests on the journeys exercised.
- Follow [references/workflow-functional-audit.md](references/workflow-functional-audit.md).

### 4. Visual, responsive, and accessibility audit

- Capture and inspect screenshots of important screens and states at the default viewports below, unless the project specifies other breakpoints.
- Evaluate hierarchy, composition, spacing, typography, density, discoverability, forms, tables, and dialogs.
- Apply [references/visual-review.md](references/visual-review.md), [references/ux-heuristics.md](references/ux-heuristics.md), and [references/accessibility.md](references/accessibility.md).
- Default viewports:
  - Desktop: 1440 × 900
  - Laptop: 1280 × 800
  - Tablet: 768 × 1024
  - Mobile: 390 × 844
- Do not claim screenshot or vision review unless it was actually performed.

### 5. Prioritise findings

- Classify every finding:
  - **P0 Critical:** serious data-loss, security-sensitive, or application-wide failure.
  - **P1 High:** primary journey blocked or important operation broken.
  - **P2 Medium:** significant usability, navigation, accessibility, or layout issue.
  - **P3 Low:** minor inconsistency or polish.
- Record route, journey, reproduction steps, expected versus actual behaviour, severity, evidence, and proposed correction for each significant finding, using [assets/audit-report.md](assets/audit-report.md).

### 6. Remediation

- After discovery and audit, modify source code to fix confirmed defects and implement justified improvements.
- Work in small, coherent groups, prioritising P0/P1 issues and blocked primary journeys.
- Follow [references/workflow-remediation.md](references/workflow-remediation.md).
- Preserve existing architecture and business logic; prefer existing components and design tokens.
- Do not add unnecessary dependencies, fake success states, placeholder functionality, or silent business-rule changes.

### 7. Regression and verification

- Repeat the original failing journey after each fix.
- Verify expected state changes, relevant adjacent workflows, console/network behaviour, and visual layout.
- Use stable targets — snapshot refs, role/name, or test-ID locators — and assertions; use `playwright-cli` traces for difficult failures.
- Follow [references/workflow-regression.md](references/workflow-regression.md).
- Never weaken tests or assertions simply to make them pass.

### 8. Completion report

- Report with [assets/audit-report.md](assets/audit-report.md): executive summary, route and journey coverage, confirmed findings, changes and files modified, playwright-cli verification results, before/after screenshots where available, and unresolved blockers and product questions.
- Do not claim complete coverage if routes, roles, states, or workflows could not be accessed or tested.

## Examples

**Input:** "Audit my bookmark manager app's UX and fix what's broken. It runs in the browser from a single HTML file."

**Output (excerpt):**

> **Inventory:** one screen (bookmark list) with three states: populated list, empty list, and the add-bookmark form; delete and export actions on each row/header.
>
> **Findings:**
> - **[P1] Delete without confirmation** — clicking Delete on a bookmark removes it instantly with no undo. Repro: click Delete on any row. Expected: confirmation step before an irreversible removal.
> - **[P2] Form accepts empty URLs** — the add form creates an entry for an empty or malformed URL. Expected: inline validation near the field.
> - **[P3] Dead "Settings" link** — the header link has `href="#"` and leads nowhere.
> - **Product question:** should the export include tags? Current behaviour is undefined; left unchanged.
>
> **Changes:** `index.html` — confirmation dialog before delete, URL validation on submit, empty-state guidance, Settings link removed.
>
> **Coverage note:** findings come from source review; no browser session was available in this environment, so runtime behaviour is unverified.

## Limitations

- Without `playwright-cli` or equivalent browser automation, complete the source-level and static analysis only, and state which journeys could not be exercised.
- Without image input, do not claim visual review; use measurable DOM/layout information instead and report visual review as not completed.
- Without backend access or credentials, document the blocker rather than fabricating a frontend-only fix.
- An automated accessibility scan, or this audit, is not a WCAG conformance claim; report automated and manual findings separately.
- Never invent product requirements, backend behaviour, credentials, test results, or successful outcomes.

## Common Issues

- **SPA routes missing from a static route table:** derive routes from the router configuration and navigation menus, then confirm each one with playwright-cli; do not infer a route from a component filename alone.
- **Brittle selectors:** prefer accessible role/name locators and stable test IDs over positional CSS selectors.
- **Authentication walls:** ask for a test account or documented credentials; never bypass access controls.
- **Unstable screenshots:** wait for the page to reach a stable state, and record route, viewport, and state with each image.
- **Operations that look successful:** a toast or animation is not proof — verify the persisted or returned state through the UI or supported test/API evidence.

## Completion standard

The task is complete only when:

- Important routes and journeys have been inventoried.
- Primary workflows have been exercised.
- Significant findings have been addressed or explicitly blocked.
- Responsive and accessibility checks have been performed where possible.
- Implemented fixes have been retested.

Think like a user, evaluate like a designer, investigate like a QA engineer, and implement like a senior frontend developer.