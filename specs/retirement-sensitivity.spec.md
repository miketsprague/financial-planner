# Earliest retirement age and sensitivity

Implements issue #79. Engine only (`src/lib/retirement-sensitivity.ts`); no UI ships in this change.

## Behaviour

- `buildRetirementAgeTable(plan, threshold = 0.9)`: for each retirement age within ±5 years of the plan's, the seeded Monte Carlo success probability and the required pot (today's money, via `solveRequiredPortfolio`). Ages that make the profile invalid are skipped. `earliestAge` is the first listed age at or above the threshold (null if none); that row has `meetsThreshold: true`, the planned age has `isPlanned: true`.
- `buildSensitivity(plan, threshold)`: required pot, change versus base, and success probability when retirement spending (±10%, ±20%), every account's expected return (±1pp, ±2pp) or the GBP/USD rate (±10%, ±15%) change.
- Both return null for invalid plans or a threshold outside (0, 1). All runs use the default seed so differences come from inputs.

## Caveats

Steps are illustrative stresses, not forecasts; no new tax or rate figures are encoded and tax is not modelled (as in the required-portfolio solver). Not advice or a promise of outcome.

## Feature flag

`NEXT_PUBLIC_FF_RETIREMENT_SENSITIVITY=true` enables any future UI via `isRetirementSensitivityEnabled()`; off by default.

## UI

The age table and stress rows are rendered by `SensitivitySection` behind `NEXT_PUBLIC_FF_SCENARIOS_UI` (see `scenario-comparison.spec.md`). Always before tax.
