# Scenario comparison with preset what-ifs

**Status:** Implemented (engine behind `NEXT_PUBLIC_FF_SCENARIOS`; UI behind `NEXT_PUBLIC_FF_SCENARIOS_UI`)

Implements issue #85. Parent: `us-uk-personal-planner.spec.md`.

## Behaviour

- Pure engine in `src/lib/scenarios.ts`; no UI yet. Gated by `NEXT_PUBLIC_FF_SCENARIOS=true` (off by default, `isScenariosEnabled`), so default behaviour is unchanged.
- A scenario is `{ id, name, plan }`; up to 6 per set. Operations: create from preset, clone (deep copy, "(copy)" suffix), rename, update plan, remove.
- `compareScenarios` returns, per scenario, the required retirement pot (`solveRequiredPortfolio`), Monte Carlo success probability (default seed) and a closing-balance-by-age series.
- Export/import: `{ kind: "financial-planner-scenarios", version: 1, scenarios }` JSON; every plan is validated with `isValidPlan`; invalid files are rejected.

## Presets

| Preset                 | Effect                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Retire earlier / later | `retirementAge` ∓ N years (default 2); null if the profile becomes invalid                                                       |
| GBP −15% vs USD        | `gbpPerUsd` ÷ 0.85. Illustrative stress, not a forecast                                                                          |
| Move to the US         | Reporting currency set to USD only                                                                                               |
| SS claim 62 vs 70      | Sets the enabled US Social Security benefit's start age and annual amount from the **user-supplied** monthly benefit at that age |

## Caveats

- Social Security claiming adjustments and PIA are unverified (see `state-benefits.ts`), so claim-age presets need the user's SSA-statement figure per age; nothing is derived.
- "Move to the US" does not model US tax, healthcare or residency effects; it is a currency re-basing placeholder until verified US-resident tax tables are encoded.
- Required pot ignores tax (as `solveRequiredPortfolio`).

## UI (behind `NEXT_PUBLIC_FF_SCENARIOS_UI`)

Off by default; also enabled per-browser with `localStorage["fp.flags.scenariosUi"] = "true"`. Independent of every other flag; with it off the page is unchanged. Implements audit finding F5 in `docs/ux/ux-audit-wave-1.md`.

- **Compare scenarios** card (`src/components/scenarios/ScenariosSection.tsx`) lists the current plan (baseline, live) plus up to 6 saved scenarios in a table: the number (required pot, today's money), Monte Carlo success chance, projected pot at retirement, ahead/short, difference vs the current plan, retirement age.
- Preset chips: retire 2 years earlier/later, £ falls 15% vs $, move to the US (currency re-basing only, with an on-page caveat). A Social Security claim-age form (62/67/70) takes the **user-supplied** monthly benefit; it only applies when an enabled US Social Security benefit exists, otherwise an error is shown. "Save snapshot" stores the current plan under a name.
- Each scenario can be renamed, cloned (limit 6 enforced, buttons disabled) or removed (with confirmation).
- Scenarios are snapshots: later edits to the current plan do not change them. They persist in `localStorage` under `financial-planner:scenarios:v1` using the existing versioned export format (`serializeScenarios`/`parseScenarios`); invalid stored data is ignored.
- Figures follow the headline: household-aware, and after tax when both `NEXT_PUBLIC_FF_HEADLINE_V2` and `NEXT_PUBLIC_FF_TAX_AWARE_SOLVER` are on (the card says "after tax"/"before tax"). Money deltas are not shown across different reporting currencies.
- **Sensitivity** card (`SensitivitySection.tsx`, spec `retirement-sensitivity.spec.md`): retirement-age table (±5 years, planned age marked, earliest age reaching the 90% target) and spending / return / £-$ stress rows. Always pre-tax; computed from a deferred copy of the plan so typing stays responsive.
- No new tax figures are introduced; all numbers come from the existing engines.

Out of scope: side-by-side chart, editing a scenario's inputs in place, scenario export/import controls.
