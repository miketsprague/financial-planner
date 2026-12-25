# Correlated Monte Carlo (issue #87)

Status: engine implemented; UI pending. Gated by `NEXT_PUBLIC_FF_CORRELATED_MONTE_CARLO`
(off by default, `isCorrelatedMonteCarloEnabled`). The existing `runMonteCarloSimulation` is unchanged.

## Behaviour (`src/lib/correlated-monte-carlo.ts`)

- Seeded (mulberry32 via `createRng`); same seed and input give identical output.
- Five correlated normal shocks per year (equity, bonds, UK CPI, US CPI, GBP/USD) via a Cholesky
  factor of a 5x5 correlation matrix. Non-positive-definite matrices return an empty result.
- Separate UK CPI and US CPI paths. GBP spending grows with UK CPI; the USD share of spending grows
  with US CPI and is converted at the simulated USD-per-GBP rate (GBP/USD uncertainty).
- FX-only USD gain on GBP assets (relevant to US tax, research doc FX row) is reported at path end
  as `balance * (fx_end - acquisitionFx)`; USD tax treatment is not modelled here.
- Joint-life longevity: one or two people with random Gompertz deaths; spending falls to
  `survivorSpendingRatio` after the first death; a path succeeds if the balance stays above zero
  until the last death. Balance is then carried forward so P10–P90 remain ordered at every age.
- Balances are reported in today's GBP (deflated by simulated UK CPI).
- 1,000 paths run in under 2 seconds (asserted in tests). Run count bounded 500–5,000.
- `SWR_BENCHMARK` (3.5–4.0%) is a US-based, secondary-sourced benchmark to display beside results.

## Verification status

All default correlations, volatilities and the Gompertz mortality (mode 88, dispersion 9) are
**ILLUSTRATIVE and UNVERIFIED**; no ONS/SSA life table or market dataset was fetched. Callers
supply real assumptions. The SWR benchmark is SECONDARY (Morningstar 2025).

## Out of scope / follow-ups

UI/fan chart wiring, USD tax on FX gains, mean-reverting inflation/FX, table-based mortality.
