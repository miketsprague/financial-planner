# Scenario comparison with preset what-ifs

**Status:** Implemented (engine only, behind feature flag; UI pending)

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
