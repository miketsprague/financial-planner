# Financial Planner — Roadmap

A UK-first, US-aware personal financial planner that also demonstrates agentic development
(spec-driven development, adversarial agent review, project memory). This file tracks what has
shipped and what is next; detail lives in `specs/`, `docs/project.context.md` and
`docs/architecture.md`.

## Shipped

- **Agent-ready repo** — `AGENTS.md`, `.github/copilot-instructions.md`, agent personas
  (`.github/agents/`), prompt templates (`.github/prompts/`), issue and PR templates, and the
  workflows `ci.yml`, `deploy.yml`, `docs-check.yml` and `copilot-setup-steps.yml`.
- **Project memory** — `docs/architecture.md`, `docs/tech-stack.md`, `docs/glossary.md`,
  `docs/project.context.md`, `docs/project.memory.md`, and sourced research in `docs/research/`.
- **Planner (UI + engines)** — profile, cash flow, accounts, goals, benefits, assumptions;
  deterministic projection, seeded Monte Carlo, insights, cross-border guide, local-only
  persistence with JSON import/export (`specs/us-uk-personal-planner.spec.md`).
- **Engines in `src/lib/` without UI yet, off by default behind `NEXT_PUBLIC_FF_*` flags** —
  `tax-config`, `income-tax`, `us-federal-tax`, `household`, `required-portfolio` (the "Your number"
  card is the only one with UI), `wrapper-tax`, `foreign-tax-credit`, `state-benefits`,
  `income-growth`, `scenarios`, `withdrawal-order`.

## Next

1. UI for the shipped engines: two-person household, tax and wrapper/withdrawal-order views,
   foreign tax credit, scenario comparison, State Pension / Social Security estimates and income
   growth.
2. en-US locale copy (currently falls back to en-GB strings).
3. Remove the superseded legacy specs once nothing references the old model.

## Not planned

Server, accounts, account linking or analytics — all data stays in the browser. Regulated advice or
tax-return preparation — the app is educational only.

## Principles

1. Humans curate specs and review; agents implement.
2. No code without a spec in `specs/` (specs win over code).
3. Financial logic is pure, deterministic and unit-tested in `src/lib/`.
4. UK defaults, locale layer for all user-facing strings and formatting.
