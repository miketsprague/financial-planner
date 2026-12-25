# Page layout: answers first, inputs second, workings last

**Status:** Implemented

Implements the layout part of issue #139 (owner's wife's feedback) and the "one headline" direction of #138. Layout only: no engine, tax or account-type changes. Input behaviour is in [input-behaviour.spec.md](./input-behaviour.spec.md).

## Background

Feedback: it is unclear where to look and where to enter information; the "you" details are split across the page while "partner" has more fields; the exchange-rate and justification panels sit above the answer. The user's question is "am I on track, and if not what will it take?", so the answer must be first, with the inputs directly below so a change can be seen against the headline.

## Acceptance Criteria

1. **Order, top to bottom:**
   1. Headline block (`#your-number`): pot needed, the "on track for" figure, the gap/surplus and the chance of success, with one verdict sentence and the today's-money / future-money toggle. No other figure competes with it.
   2. Section links (`nav`, "Jump to") to Who's in the plan, Income and cash flow, Accounts, Compare scenarios, Assumptions, Details and How this is calculated.
   3. Inputs: Who is in the plan?, Income and cash flow, Accounts, Future goals, Retirement benefits (and the partner's benefits), Compare scenarios (saved scenarios), Assumptions (open).
   4. Details (`#details`): dashboard tiles, projection chart, insights, survivor case, retirement-age sensitivity.
   5. How this is calculated (`#calculation`), a collapsed-by-default `<details>`: the tax caveat, pre-tax figure and tax breakdown, GBP/USD exchange-rate view, target success chance, rules of thumb and the assumptions disclosure.
   6. Cross-border guide, data controls and disclaimer.
2. **One answer.** The headline block is the only place the pot needed, on-track figure, gap and chance of success appear as large figures. When the headline flag is off, the legacy dashboard tiles and "Your number" card stay at the top as the headline, exactly as before.
3. **Who is in the plan?** shows a "You" card and, in a household, a "Partner" card with identical fields in identical order: name, current age, planned retirement age, plan-until age, employment, US-person tick. Plan-wide settings (reporting currency, years UK-resident, and in a household the US filing election and survivor spending ratio) sit below the cards. Without a household, only the fields the model can store for a single person are shown (no name/employment).
4. **Income and cash flow** holds your take-home income, the partner's take-home income (in a household, same field structure and a visible currency selector), current spending and retirement spending.
5. The age-order validation error is shown in the Who is in the plan? section.
6. Every feature flag keeps working: UI flags default on and hide their section when off (headline v2, household UI, survivor case, dual-currency headline, scenarios UI, tax-aware solver). Hiding a section never leaves an empty anchor in the jump links.
7. **Stable layout.** Section order and presence depend only on flags and the one-person/two-person mode, never on the values typed. The calculation `<details>` open/closed state is owned by the user.
8. The previous account-type names, calculations and stored plan schema are unchanged.

## UI / UX

- `HeadlineCard` renders only the answer block. `HeadlineDetails` renders the workings. Both receive the same solved result from `useHeadlineSolve` so the solver runs once.
- `PeopleSection` replaces `ProfileSection` and `HouseholdSection`; `CashFlowSection` gains an optional partner income.
- All copy comes from `src/locales/`.

## Out of scope

A wizard or stepper, collapsing inputs, changes to account types, new engines, and tabs for the details area.
