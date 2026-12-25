# Tax-aware "Your number" (after-tax required portfolio)

Source: `docs/ux/ux-audit-wave-1.md` finding F3 (pre-tax "Your number") and F6/F10 (MFJ/MFS, unverified assumptions); sourced figures in `docs/research/us-uk-tax-investing-retirement.md`. **Status:** Implemented behind `NEXT_PUBLIC_FF_TAX_AWARE_SOLVER` (off by default; requires `NEXT_PUBLIC_FF_HEADLINE_V2`, which renders the hero).

## Goal

Answer "what pot do we need so that our target spending is what we keep after UK and US tax?", household-aware, using the existing engines and the year-keyed `tax-config.ts` tables. No new tax figures are encoded.

## Behaviour (`src/lib/tax-aware-solver.ts`)

`solveTaxAwareRequiredPortfolio(plan, options?)`:

1. Takes the first retirement year (household retirement age) in today's money, in GBP: net spending, each person's State Pension / Social Security / other benefits (deflated by `inflationRate`).
2. Splits balances into person x wrapper buckets (cash/property/other untaxed; joint accounts 50/50; with no balances, pension-style taxation).
3. Bisects for the gross withdrawal `W` so that benefits + `W` − tax = spending. Tax per person: UK income tax and CGT via `calculateWithdrawal` (SIPP lump sum, 401k/IRA, GIA, ISA/Roth untaxed) and `calculateUkIncomeTax` for benefits; US residual via `calculateForeignTaxCredit` (UK tax credited; Social Security UK-only per treaty).
4. Filing: household US persons only. `filingElection` `mfj` combines both spouses' income; `mfs` taxes each US person separately; `auto` (default) picks the lower residual US tax. Both residuals are reported. No US person => no US tax.
5. `grossUpFactor = W / (spending − benefits)` (>= 1) is passed to `solveRequiredPortfolio` as the new `withdrawalGrossUp` option, scaling every year's net withdrawal need (negative net flow) and the rule-of-thumb figures. The Monte Carlo solve is otherwise unchanged; `withdrawalGrossUp` defaults to 1 so the legacy solver is unchanged.

Returns the after-tax pot, the pre-tax pot, first-year breakdown, filing election/applied status, `usesUnverifiedFigures`, `weakestStatus` (from the tables actually used: MFS brackets, foreign tax credit, pension access age are unverified), a tax-year label and a list of simplifying assumptions.

## UI (flag on)

`HeadlineCard` (`taxAware` prop): "After tax" badge replaces "Before tax"; the amber panel states the after-tax meaning and the pre-tax comparison; a breakdown (benefits, gross withdrawal, UK tax, US tax after credit, gross-up) and filing status (applied vs elected, MFJ/MFS comparison); a prominent unverified-figures callout when applicable; and the assumptions disclosure lists the tax-aware assumptions. If the plan cannot be solved the "unavailable" message is shown. Copy lives in `src/locales/en-GB` (`headline.taxAware`).

## Limitations

Representative first-year tax applied to all later years (constant gross-up); thresholds assumed indexed; UK residence assumed; ISA annual US tax/PFIC, RMDs, state taxes, NI and the 10% early-withdrawal penalty not modelled; GIA gain share is an illustrative 50%; a plan without a household has no US person flag.

## Feature flag

`NEXT_PUBLIC_FF_TAX_AWARE_SOLVER` (`isTaxAwareSolverEnabled`) is on by default; `false` (env, or `localStorage["fp.flags.taxAwareSolver"]`) turns it off. Other flags unchanged.

## Tests

`src/lib/tax-aware-solver.test.ts`, `withdrawalGrossUp` cases in `required-portfolio.test.ts`, flag test, and `HeadlineCard.test.tsx` tax-aware cases.
