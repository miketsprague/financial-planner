# Project Context

> Last updated: after the US–UK personal planner rebuild
> (`specs/us-uk-personal-planner.spec.md`)

## What This Project Is

A US–UK cross-border personal financial planning web app that doubles as a showcase for agentic
development workflows (spec-driven, adversarial multi-agent review, project memory, post-merge
docs-check).

## Current Milestone

**Phase 4 — US–UK Personal Planner Rebuild**

The application has been rebuilt end-to-end from `specs/us-uk-personal-planner.spec.md`,
superseding the earlier single-balance quick-start projection, assumptions panel, and plan
manager. The planner now models a full plan — profile, cash flow, accounts, one-off goals,
retirement benefits, and assumptions — with a deterministic year-by-year projection, a seeded
Monte Carlo simulation, deterministic plan insights, and a sourced cross-border guide.

## What Is Complete

- ✅ Agentic infrastructure (CI, deploy, docs-check, agent personas, spec workflow)
- ✅ Project memory and documentation structure (`docs/`, `AGENTS.md`)
- ✅ New domain model (`src/types/index.ts`): `Plan`, `Profile`, `CashFlow`, `Account`, `Goal`,
  `Benefit`, `Assumptions`, `ProjectionPoint`, `MonteCarloResult`, `Insight`, `PlanEnvelope`
- ✅ Currency normalisation and GBP/USD conversion (`src/lib/currency.ts`)
- ✅ Deterministic projection engine with contribution/withdrawal allocation
  (`src/lib/calculations.ts`), covering accumulation and retirement phases, inflation-indexed
  spending, benefit growth, and one-off goal flows
- ✅ Seeded Monte Carlo simulation (`src/lib/monte-carlo.ts`) — 500–5,000 paths, nearest-rank
  percentiles, deterministic and repeatable for a given seed
- ✅ Deterministic plan insights and per-account cross-border considerations
  (`src/lib/insights.ts`)
- ✅ The example plan for a mid-thirties US citizen resident in the UK for eight years
  (`src/lib/example-plan.ts`)
- ✅ Versioned, defensively-validated `localStorage` persistence and JSON import/export
  (`src/lib/plan-storage.ts`), under a new storage key distinct from the legacy plan-array model
- ✅ Full dashboard UI: plan-health metrics, projection chart (deterministic + Monte Carlo band,
  nominal/today's-money toggle, accessible text summary), insights panel, focused editing
  sections (profile, cash flow, accounts, goals, benefits, assumptions), cross-border guide, and
  import/export/reset controls with confirmation dialogs
- ✅ Persistent disclaimer footer
- ✅ Comprehensive unit tests for every pure function in `src/lib/`, plus hook and page-level
  tests
- ✅ Scenario comparison engine with preset what-ifs (`src/lib/scenarios.ts`, flag
  `NEXT_PUBLIC_FF_SCENARIOS`, off by default; compare/sensitivity UI behind
  `NEXT_PUBLIC_FF_SCENARIOS_UI`)
- ✅ Sourced, year-keyed tax tables (`src/lib/tax-config.ts`) built from `docs/research/`
- ✅ UK income tax/NI (`income-tax.ts`) and US federal tax (`us-federal-tax.ts`) engines
- ✅ Two-person household projection (`household.ts`; editor UI and household-aware projection/Monte Carlo/
  solver/insights behind `NEXT_PUBLIC_FF_HOUSEHOLD_UI`; per-person US-person flag works without a household)
- ✅ Required-portfolio solver (`required-portfolio.ts`; "Your number" card behind
  `NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO`, off by default and unset in all workflows)
- ✅ Headline V2 hero (`HeadlineCard`, `src/lib/headline.ts`, flag `NEXT_PUBLIC_FF_HEADLINE_V2`, default on; spec `specs/headline-clarity.spec.md`)
- ✅ Tax-aware "Your number" (`src/lib/tax-aware-solver.ts`, flag `NEXT_PUBLIC_FF_TAX_AWARE_SOLVER`, default on; needs Headline V2; spec `specs/tax-aware-solver.spec.md`)
- ✅ Survivor case (`src/lib/survivor-case.ts`, `SurvivorCaseCard`, flag `NEXT_PUBLIC_FF_SURVIVOR_CASE`) and
  dual £/$ headline with editable FX (`src/lib/dual-currency.ts`, `DualCurrencyHeadline`, flag
  `NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE`, needs Headline V2); both default on, no new data-model
  fields; spec `specs/survivor-case-dual-currency.spec.md`
- ✅ UI flags default on (HEADLINE_V2, HOUSEHOLD_UI, TAX_AWARE_SOLVER, SURVIVOR_CASE,
  DUAL_CURRENCY_HEADLINE, SCENARIOS_UI; `false` disables); default plan retires at 50; scenarios UI no longer
  offers move-to-US / SS claim-age presets (engine retained)
- ✅ Page layout (issue #139; spec `specs/page-layout.spec.md`): headline answer block first, then inputs (`PeopleSection` with identical You/Partner cards, income and cash flow, accounts, goals, benefits, scenarios, assumptions), then details, then a collapsed "How this is calculated" panel (`HeadlineDetails`: tax, FX, assumptions). Layout only; no engine changes
- ✅ Wrapper gross-to-net tax (`wrapper-tax.ts`), foreign tax credit (`foreign-tax-credit.ts`),
  State Pension / Social Security estimators (`state-benefits.ts`), salary growth and employer
  contributions (`income-growth.ts`), withdrawal-order comparison (`withdrawal-order.ts`) — all
  engines only, off by default behind flags, no UI yet
- ✅ Earliest-retirement-age table and sensitivity engine (`src/lib/retirement-sensitivity.ts`, flag
  `NEXT_PUBLIC_FF_RETIREMENT_SENSITIVITY`, off by default; UI pending)
- ✅ Correlated Monte Carlo engine with UK/US CPI, GBP/USD and joint-life longevity
  (`src/lib/correlated-monte-carlo.ts`, flag `NEXT_PUBLIC_FF_CORRELATED_MONTE_CARLO`, off by
  default; UI pending; defaults illustrative/unverified)

## What Is In Progress / Next

- ⏳ UI for the engines above (household, tax, wrapper/withdrawal order, scenarios, benefits)
- ⏳ Optional: remove now-superseded legacy specs (`inflation-adjusted-projections.spec.md`,
  `configurable-income-replacement-ratio.spec.md`, `projection-initial-balance.spec.md`) once the team is
  confident no reference to the old model remains
- ⏳ en-US locale copy (currently falls back to en-GB strings; US product/filing names are already
  retained regardless of interface language)

## What Is Blocked

Nothing currently blocked.

## Active Specs

| Spec                                            | Status                               |
| ----------------------------------------------- | ------------------------------------ |
| `us-uk-personal-planner.spec.md`                | Implemented                          |
| `required-portfolio-solver.spec.md`             | Implemented (behind flag)            |
| `two-person-household.spec.md`                  | Engine implemented behind flag       |
| `scenario-comparison.spec.md`                   | Engine implemented behind flag       |
| `withdrawal-order.spec.md`                      | Engine implemented behind flag       |
| `input-behaviour.spec.md`                       | Implemented                          |
| `inflation-adjusted-projections.spec.md`        | Superseded — implementation replaced |
| `configurable-income-replacement-ratio.spec.md` | Superseded — implementation replaced |
| `projection-initial-balance.spec.md`            | Superseded — implementation replaced |
