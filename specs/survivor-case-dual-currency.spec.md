# Survivor case and dual £/$ headline

Source: `docs/ux/ux-audit-wave-1.md` findings F8 (survivor case has no UI), F9 (no USD figure or visible FX alongside the number) and F10 (unverified assumptions not surfaced). **Status:** Implemented behind two flags that are now **on by default**; an explicit `false` (env or `localStorage`) turns them off.

## Goal

1. Show what the surviving spouse needs if one of a couple dies: single-filer tax, transferred State Pension / Social Security, and an explicit, editable spending assumption.
2. Show the headline "Your number" in both GBP and USD with the FX rate visible, editable and disclosed as an unverified assumption.

No new tax figures are encoded: tax comes from the existing year-keyed engines (`income-tax`, `us-federal-tax`, `foreign-tax-credit`, `wrapper-tax` via `tax-aware-solver`).

## Survivor case (`src/lib/survivor-case.ts`)

`computeSurvivorCase(plan, { deceased, deathAge, spendingRatio? }, { taxAware? })` for a plan with a valid household:

- Inputs are normalised (`normaliseSurvivorInput`): `deathAge` is the deceased's own last age, rounded and clamped to `currentAge + 1 … planningAge`; `spendingRatio` defaults to `household.survivorSpendingRatio` and is clamped to 0–1.
- The scenario is a copy of the plan with the deceased's `planningAge` (and `retirementAge`, if later) cut to `deathAge` and `survivorSpendingRatio` applied (`applySurvivorScenario`). The existing household engine then provides: pooled accounts passing to the survivor, deceased's income and benefits stopping, the higher of the two State Pensions / Social Security transferring, and survivor-scaled spending.
- Results: the pot needed in the scenario vs if both live, projected balance and gap (today's money), success probability, years alone and the survivor's start age, and for the first survivor year the spending, benefits (with the inherited top-up) and tax.
- First-year survivor tax (`solveSingleFilerYear` in `tax-aware-solver.ts`): UK income tax/CGT, plus US **single-filer** tax with the UK tax credited when the survivor is a US person. Skipped (null) while the survivor is still earning.
- `taxAware` solves the pots after UK/US tax like the headline; otherwise before tax. Both are labelled.
- Carries `usesUnverifiedFigures`, `weakestStatus`, a tax-year label and the assumption list.

### Data model

No new stored fields. `Household.survivorSpendingRatio` (already stored, validated 0–1, schema v2) is the editable spending assumption. Who dies and at what age are UI state, not persisted, so there is no migration. An unusable stored ratio cannot reach the engine (`plan-storage` rejects it; the engine also clamps).

### UI (`SurvivorCaseCard`, flag `NEXT_PUBLIC_FF_SURVIVOR_CASE`)

Controls: who dies first, age at death, survivor spending ratio (writes `survivorSpendingRatio`). Output: the number with before/after-tax badge, the both-live comparison, a short/ahead verdict, years alone, first-year breakdown, single-filing note, an unverified callout and a "What this assumes" disclosure. No household shows a prompt to add a partner; an invalid household shows a notice.

## Dual-currency headline (`src/lib/dual-currency.ts`, `DualCurrencyHeadline`, flag `NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE`)

- `toDualCurrency(amount, reportingCurrency, gbpPerUsd)` returns GBP and USD amounts and both rates, or `null` for an unusable rate (never a silent 1:1) or non-finite amount.
- Rendered inside the Headline V2 hero (so it needs `NEXT_PUBLIC_FF_HEADLINE_V2`), on the same basis (today's/nominal) as the hero. Shows both amounts, "≈ X at R GBP per USD", an editable rate field and an "Unverified exchange rate" badge with a disclosure.
- The rate edits `assumptions.gbpPerUsd` (existing field, same as the Assumptions section). Because that rate also values non-reporting-currency accounts, changing it can change the number itself; the disclosure says so. The rate is user-supplied, not live, and not verified.
- No new data-model fields.

## Feature flags

`NEXT_PUBLIC_FF_SURVIVOR_CASE=true` and `NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE=true` at build time, or `localStorage` `fp.flags.survivorCase` / `fp.flags.dualCurrencyHeadline` = `"true"`. Both default **on**; set `NEXT_PUBLIC_FF_*=false` or `localStorage` `"false"` (which wins over the env) to disable. Other flags unchanged.

## Limitations

First-year survivor tax is applied only to the first survivor year, in today's money, with 2026 tables. Not modelled: the year-of-death joint return, qualifying-surviving-spouse status, survivor-specific pension/ISA rules, inheritance tax, joint-life correlated mortality (`correlated-monte-carlo`), a spending change before the first death, and future FX movement in the conversion.

## Tests

`src/lib/survivor-case.test.ts` (incl. `solveSingleFilerYear`), `src/lib/dual-currency.test.ts`, `src/lib/feature-flags.test.ts`, `src/hooks/new-flag-hooks.test.ts`, `SurvivorCaseCard.test.tsx`, `DualCurrencyHeadline.test.tsx`, `HeadlineCard.test.tsx`, `src/app/page.flags.test.tsx`.
