# Core consolidation

Implements issue #138 (wave 4C). Consolidation only: headline numbers are unchanged except where stated.

## Behaviour

1. **Always a household.** `Plan.household` is required. `Household.partner` is optional; absent means a household of one. `createSoloHousehold(profile)` builds it (auto filing, `primaryIsUsPerson` from the profile, 70% survivor ratio). `addPartner` / `removePartner` switch between one and two people; removing a partner also drops joint accounts. The household engine is the only path for projection, Monte Carlo, solver and insights; a household of one uses an internal stand-in partner with no income, accounts or benefits, so its numbers equal the old single-person ones.
2. **One solver.** `solveTaxAwareRequiredPortfolio` is the only user-facing "your number". The headline, survivor case, scenario table and sensitivity all use it (all after tax). `solveRequiredPortfolio` remains as the pre-tax primitive it calls. The survivor case needs a partner (null otherwise; the card offers "Add a partner").
3. **No UI flags.** HEADLINE_V2, HOUSEHOLD_UI, TAX_AWARE_SOLVER, SURVIVOR_CASE, DUAL_CURRENCY_HEADLINE and SCENARIOS_UI are removed; their features are unconditional. The legacy `YourNumberCard` and `REQUIRED_PORTFOLIO` flag (dead once the headline was unconditional) are removed. `feature-flags.ts` keeps only the off-by-default engine flags.
4. **One disclosure.** Per-figure "unverified" badges and boxes are replaced by a single "Confirm with your advisor" note in the headline card: first-order estimate, UK and US rules as at 2026, secondary-source figures, niche cases (PFIC, foreign tax credit limits) not modelled. Assumption lists stay in "How this is calculated".
5. **Saved plans.** Schema version 3. v1 and v2 saves, which have no household, load with a household of one built from the profile (including its US-person flag); all other fields are unchanged. Plans with a household load as before. Versions above 3 are rejected.

## Out of scope

Layout (issue #143), unwired engines (kept, not exposed), niche tax cases, move-to-US and early Social Security scenarios.

## Known simplification

A solo US person is compared on MFJ vs MFS brackets because the applied filing status has no "single" value. This predates this change and is kept so headline numbers do not move.

## Tests

Storage migration (v1/v2 to v3), household edit helpers, solo-versus-old numeric parity, survivor null without a partner, single advisor disclosure on the page, always-on sections.
