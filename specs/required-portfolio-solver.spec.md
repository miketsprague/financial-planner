# Required-portfolio solver ("Your number")

Issue: #75. **Status:** Implemented (behind feature flag; UI is the opt-in "Your number" card).

## Behaviour

- `solveRequiredPortfolio(plan, options)` returns the pot needed **at retirement age**, in today's money, such that the seeded Monte Carlo success probability over `retirementAge..planningAge` is at least `threshold` (default 0.9).
- Binary search on the pot, reusing one pre-drawn shock matrix (common random numbers) so success is monotone in the pot and results are deterministic for a given seed.
- Retirement-phase cash flow matches `projectPlanWithReturnShock`: growth on the opening balance, then inflated retirement spending, benefits and goals. Return is the balance-weighted expected return of the plan's accounts (simple mean when all balances are zero, 0 with no accounts). Volatility and runs come from `plan.assumptions`.
- Returns `{ requiredPot, successProbability, threshold, rule4Percent, rule3_5Percent, seed, runs }`, or `null` for an invalid plan or invalid threshold (not in (0, 1)). Unreachable thresholds return `null`.
- Rule-of-thumb cross-checks: first-year retirement spending (today's money, net of benefits already payable at retirement age, floored at 0) divided by 0.04 and 0.035.
- Gap/surplus = projected balance at retirement in today's money minus `requiredPot`.

## Feature flag

Dashboard card "Your number" is off by default. Enable with `NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO=true` at build time or `localStorage["fp.flags.requiredPortfolio"] = "true"` in the browser.

`NEXT_PUBLIC_FF_HEADLINE_V2=true` replaces this card with the hero in `specs/headline-clarity.spec.md` (no need to also set `REQUIRED_PORTFOLIO`). Neither flag is set in any workflow, so neither is on in production.

## Out of scope

Tax is not modelled; figures are pre-tax. Earliest-retirement-age search is a follow-up.
