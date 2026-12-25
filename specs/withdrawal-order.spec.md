# Withdrawal order engine

**Status:** Implemented (engine only, behind feature flag; UI pending)

Implements issue #81. Research: PR #88. Engine only (`src/lib/withdrawal-order.ts`); no UI ships in this change.

## Behaviour

`compareWithdrawalStrategies(input)` funds an after-tax spending target for one tax year from account balances (ISA, SIPP, 401k, IRA, Roth, GIA) under each strategy and compares after-tax outcomes.

Strategies: `proportional` (pro rata by balance), `taxable-first` (GIA, ISA, SIPP/401k/IRA, Roth), `bracket-filling` (tax-deferred up to an ordinary-income ceiling, then GIA/ISA/Roth, then remaining tax-deferred), `roth-ladder` (bracket-filling plus conversion of spare room from 401k/IRA to Roth).

- Taxes come from `calculateWithdrawal`, so all figures are the dated, sourced config tables in `tax-config.ts`. No new figures are encoded.
- Outcomes are given for the selected profile and for a UK-resident and a US-resident view of the same draws (`ukView`, `usView`); `best` names the lowest-tax fully-funded strategy per view.
- ISA is treated as US-taxable annually (growth via `isaAnnualUsTax`) for US taxpayers; PFIC-constrained funds are flagged, not modelled.
- Bracket-filling ceiling: UK = personal allowance + basic-rate band (£50,270), never above the £100k taper threshold; US = top of the 12% bracket + standard deduction; lower of the two when both apply; overridable.
- Warnings flag the UK 60% effective-rate zone and PA taper (£100,000–£125,140).
- Roth conversions create US-only tax, paid from the spending pot; not applicable to UK-only people.
- SIPP is excluded below the UK minimum access age (2028 rise unverified).

## Caveats

Single year; the future-tax benefit of conversions is not modelled, so lowest tax this year is not a lifetime recommendation. SWR benchmarks (Morningstar ~3.9% / 30y, 3.5% / 35y) are US-based: cross-check only. Educational only, not advice (see the main spec's out-of-scope list).

## Feature flag

`NEXT_PUBLIC_FF_WITHDRAWAL_ORDER=true` enables any future UI via `isWithdrawalOrderEnabled()`; off by default.
