# Specs Directory

This directory contains **feature specifications** — the source of truth for every feature in Financial Planner.

## Workflow

```
GitHub Issue → Spec file here → Implementation PR → Review → Merge
```

**No spec = no implementation.** If an issue is assigned to `@copilot` and no spec file exists in this directory, the agent must stop and ask for a spec before writing any code.

This rule is enforced by:

- `.github/agents/implement.agent.md` — the implementer agent's own instructions
- `.github/PULL_REQUEST_TEMPLATE.md` — every PR links the spec or issue it implements

---

## How to Write a Spec

Each spec is a Markdown file named `<feature-slug>.spec.md` and lives in this directory.

### Required Sections

```markdown
# Feature Name

## Background

Why this feature exists. Link to the GitHub issue.

## User Stories

One or more "As a user, I want ... so that ..." statements.

## Acceptance Criteria

A numbered, testable list. Each criterion must be independently verifiable.

## Data Model

Types, interfaces, or data structures introduced or modified.

## Business Logic

Pure-function contracts: inputs → outputs. Include edge cases.

## UI / UX

Component breakdown, interactions, and locale requirements.

## Non-Functional Requirements

Performance, accessibility, locale, security constraints.

## Out of Scope

Explicitly list what this spec does NOT cover.
```

### Good Acceptance Criteria

Acceptance criteria must be **specific, testable, and unambiguous**. For example:

✅ Good:

> `projectSavings()` returns a `ProjectionDataPoint[]` where every point with `age >= retirementAge` has `isRetired: true`.

❌ Bad:

> The chart should look nice and show retirement data.

---

## Spec Lifecycle

| Status      | Meaning                                      |
| ----------- | -------------------------------------------- |
| Draft       | Being written — not ready for implementation |
| Ready       | Reviewed and signed off — ready to implement |
| Implemented | Feature is live in `main`                    |
| Superseded  | Replaced by a newer spec                     |

Add a `**Status:**` line at the top of each spec.

---

## Index

| Spec                                                                                             | Status      | Notes                                                        |
| ------------------------------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------ |
| [us-uk-personal-planner.spec.md](./us-uk-personal-planner.spec.md)                               | Implemented | Current planner model (parent of the specs below)            |
| [required-portfolio-solver.spec.md](./required-portfolio-solver.spec.md)                         | Implemented | Issue #75; pre-tax primitive behind the tax-aware solver     |
| [two-person-household.spec.md](./two-person-household.spec.md)                                   | Implemented | Issue #72; engine only, UI pending                           |
| [scenario-comparison.spec.md](./scenario-comparison.spec.md)                                     | Implemented | Issue #85; engine only, UI pending                           |
| [withdrawal-order.spec.md](./withdrawal-order.spec.md)                                           | Implemented | Issue #81; engine only, UI pending                           |
| [core-consolidation.spec.md](./core-consolidation.spec.md)                                       | Implemented | Issue #138; always-household, one solver, no UI flags        |
| [home-and-move.spec.md](./home-and-move.spec.md)                                                 | Implemented | Issue #140; Home asset, mortgage, sell/buy events, SDLT      |
| [input-behaviour.spec.md](./input-behaviour.spec.md)                                             | Implemented | Issue #139; responsive, blank-able, currency-labelled inputs |
| [page-layout.spec.md](./page-layout.spec.md)                                                     | Implemented | Issue #139; answers first, inputs second, workings last      |
| [inflation-adjusted-projections.spec.md](./inflation-adjusted-projections.spec.md)               | Superseded  | Replaced by the planner rebuild                              |
| [projection-initial-balance.spec.md](./projection-initial-balance.spec.md)                       | Superseded  | Replaced by the planner rebuild                              |
| [configurable-income-replacement-ratio.spec.md](./configurable-income-replacement-ratio.spec.md) | Superseded  | Replaced by the planner rebuild                              |
