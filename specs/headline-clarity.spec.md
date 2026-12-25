# Headline clarity ("Your number" hero)

Source: `docs/ux/ux-audit-wave-1.md` findings F1, F3 (disclosure only) and F4, plus the unverified-assumption part of F10. **Status:** Implemented behind `NEXT_PUBLIC_FF_HEADLINE_V2` (on by default; `false` turns it off).

## Background

With `NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO` on, "Your number" sat below five generic tiles, showed a different basis (today's money) from the tiles (nominal), used the raw `inflationRate` instead of the reporting currency's CPI, mixed a 32% plan success with a 90% target, and carried the pre-tax warning in `text-xs` print.

## Behaviour (flag on)

- `HeadlineCard` is the first section on the page and is shown regardless of `NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO`; the legacy `YourNumberCard` is not rendered.
- One basis everywhere: **today's money by default**, with a "Future money (nominal)" toggle (`aria-pressed` buttons). The toggle drives the number, the balance, the gap and the dashboard "You are on track for" tile, and every dashboard tile is suffixed with its basis.
- Today's money uses `todaysMoneyInflationRate(assumptions, reportingCurrency)`, not `assumptions.inflationRate`. Nominal number = today's-money number × (1 + rate)^(years to retirement).
- Plain-English verdict, e.g. "You are £467k short. On your current plan you have a 32% chance of not running out of money; a 90% chance needs £952k." Separate tiles: "Chance of success on your current plan" (full Monte Carlo) and "Chance of success if you hit your number" (the solver target).
- Pre-tax: a "Before tax" badge beside the number plus an amber caveat panel in normal body text. The pre-tax nature of the solver is unchanged.
- "What this number assumes" disclosure (`<details>`): tax years encoded (`UK 2026/27 · US 2026`), a badge from the weakest `verifiedStatus` across `tax-config.ts` tables ("Contains unverified figures" unless all are `verified`), and general assumptions. The solver applies no tax, so the badge states that the figures are indicative.

## Pure logic

`src/lib/headline.ts`: `computeHeadlineFigures(plan, requiredPotTodays, balanceNominal, basis)` and `getTaxAssumptionStatus()`. All copy is in `src/locales/en-GB` (`headline`, `dashboard.*V2`).

## Legacy fix (flag off)

`YourNumberCard` also now deflates with `todaysMoneyInflationRate` (identical for GBP or without `separateInflationPaths`).

## Feature flag

`NEXT_PUBLIC_FF_HEADLINE_V2` (`isHeadlineV2Enabled`) is on by default; `false` (env, or `localStorage["fp.flags.headlineV2"]`) turns it off. Flag state: `NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO` (legacy card) is also off by default and unset in every workflow, so the deployed site shows neither card.

## Out of scope

Net-of-tax solving, household awareness, scenario comparison, flag removal.
