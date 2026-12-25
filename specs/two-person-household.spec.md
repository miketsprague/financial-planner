# Spec: Two-person household model (issue #72)

**Status:** Implemented (engine only, behind feature flag; UI pending)

## Summary

Optional `Plan.household` adds a second person to a plan. The plan's top-level `profile`, `accounts` and `benefits` stay the primary person's, so plans without a household are unchanged.

## Data model

- `Household`: `primaryEmployment`, `partner`, `jointAccounts`, `survivorSpendingRatio` (0–1, default 0.7).
- `HouseholdMember`: name, currentAge, retirementAge, planningAge, employment, takeHomeIncome, accounts, benefits.

## Schema migration (v1 → v2)

`CURRENT_SCHEMA_VERSION` is 2. v1 envelopes still load (no household); new saves are v2. Unknown versions are rejected. A present-but-malformed `household` makes the plan invalid.

## Projection (`projectHousehold`, `src/lib/household.ts`)

- Each person earns take-home income until their own retirement; contributions per owner; joint-account contributions continue while either works.
- Balances are pooled; on death the deceased's accounts pass to the survivor and their income, contributions and benefits stop.
- Spending uses retirement spending once all living people are retired; × `survivorSpendingRatio` after the first death.
- Survivor receives max(own, deceased's) state benefits (UK State Pension / Social Security); other benefits do not transfer. This is a simplification.

## Feature flag

`NEXT_PUBLIC_FF_HOUSEHOLD=true` enables household UI via `isHouseholdEnabled()`; off by default. No UI ships in this change.

## Acceptance

Each person has own income/accounts/benefits; survivor scenarios tested; v1 plans migrate.
