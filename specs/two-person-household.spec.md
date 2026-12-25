# Spec: Two-person household model (issue #72)

**Status:** Engine implemented; editor UI implemented behind `NEXT_PUBLIC_FF_HOUSEHOLD_UI` (on by default; `false` turns it off)

## Summary

Optional `Plan.household` adds a second person to a plan. The plan's top-level `profile`, `accounts` and `benefits` stay the primary person's, so plans without a household are unchanged.

## Data model

- `Household`: optional `primaryName`, `primaryIsUsPerson` (default false) and `filingElection` (`auto` | `mfj` | `mfs`, default `auto`); `primaryEmployment`, `partner`, `jointAccounts`, `survivorSpendingRatio` (0–1, default 0.7).
- `HouseholdMember`: name, optional `isUsPerson`, currentAge, retirementAge, planningAge, employment, takeHomeIncome, accounts, benefits.

## Schema migration (v1 → v2)

`CURRENT_SCHEMA_VERSION` is 2. v1 envelopes still load (no household); new saves are v2. Unknown versions are rejected. A present-but-malformed `household` makes the plan invalid. The Household UI fields are optional and validated when present (booleans, strings, a known filing election), so plans saved before them load unchanged with defaults; the schema version is not bumped. Member names may be empty while being edited.

## Projection (`projectHousehold`, `src/lib/household.ts`)

- Each person earns take-home income until their own retirement; contributions per owner; joint-account contributions continue while either works.
- Balances are pooled; on death the deceased's accounts pass to the survivor and their income, contributions and benefits stop.
- Spending uses retirement spending once all living people are retired; × `survivorSpendingRatio` after the first death.
- Survivor receives max(own, deceased's) state benefits (UK State Pension / Social Security); other benefits do not transfer. This is a simplification.

## Feature flag

`NEXT_PUBLIC_FF_HOUSEHOLD=true` is the original engine flag (`isHouseholdEnabled()`, no UI callers). The editor UI uses a separate flag, `NEXT_PUBLIC_FF_HOUSEHOLD_UI` (or `localStorage["fp.flags.householdUi"]`); on by default, `"false"` turns it off. See "Household UI".

## Acceptance

Each person has own income/accounts/benefits; survivor scenarios tested; v1 plans migrate.

## Household UI (`NEXT_PUBLIC_FF_HOUSEHOLD_UI`)

Flag off: the page is unchanged for single-person plans.

Flag on adds a "Who is in the plan?" section (_Just me_ / _Me and a partner_; going back to _Just me_ asks for confirmation because it drops the partner, their accounts/benefits and joint accounts):

- Per person: name, employment, US-person flag; partner also current/retirement/planning age and take-home income. The primary's ages, take-home income, household spending and goals stay in the existing Profile / Cash flow / Goals sections.
- Retirement is edited as an age (the model has no dates of birth); the UI shows "Retires in N years".
- Household: US filing election (MFJ / MFS / auto lower-tax) and survivor spending ratio. The election is stored and surfaced in an insight; **projections do not yet apply US tax**.
- Accounts: one list with an **Owner** (You / Partner / Joint) and the existing wrapper type per account. Storage still keeps three lists (`accounts`, `partner.accounts`, `jointAccounts`); changing owner moves the account. Partner benefits have their own section.

### US-person status and discoverability

- US-person status is a **per-person input that does not require a household**: `Profile.isUsPerson` (optional boolean; unset on older plans is treated as false, so old saved plans load unchanged) is a "US citizen or US tax resident" checkbox in the Profile section. New plans default it to true because the audience is US-UK dual citizens. `isPrimaryUsPerson(plan)` reads `household.primaryIsUsPerson` when a household exists, else the profile; the two are kept in sync (`setPrimaryUsPerson`, `updateHouseholdFields`). Creating a household copies the primary's status to the partner by default; the partner checkbox is visible in the Household section.
- The "no US tax is applied" messages say how to fix it (tick the Profile checkbox, or the partner's in the Household section).
- The Household section is always on the page (default-on flag) between the insights and the Profile section. The survivor card, shown for single-person plans, has an **Add a partner** button that creates the household and scrolls/focuses the editor.

### Household-aware numbers

When `plan.household` exists, every number is for the household, never the primary alone:

- Projection/chart: `projectHousehold` (now includes shared goals, keyed by the primary's age). The chart's age axis is the primary's age; household retirement = the later retirement, in the primary's age (`householdRetirementAge`).
- Monte Carlo: `runMonteCarloSimulation` dispatches to `projectHouseholdWithReturnShock` (one shared market shock per year). Invalid household ⇒ empty result.
- Required portfolio ("Your number"): starts at household retirement; spending, state benefits (with survivor top-up), goals and survivor ratio come from the household; expected return is the balance-weighted blend of all accounts. Invalid household ⇒ `null`.
- Net worth, annual savings, contributions and insights use all accounts and both people (early-access checks per person).
- Not yet household-aware (no UI): correlated Monte Carlo, scenarios, withdrawal order, retirement sensitivity.

### Imports and the flag off

A household JSON never silently shows single-person numbers. Household numbers are always used; with the flag off a non-dismissible alert says the plan includes a partner that cannot be viewed or edited yet. If the partner's ages are out of order (current ≤ retirement ≤ planning) an alert explains why household figures are unavailable.
