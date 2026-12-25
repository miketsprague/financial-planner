# Input behaviour (responsive, blank-able, currency-labelled fields)

**Status:** Implemented

Implements the input-behaviour part of issue #139 (user feedback). Page layout/ordering changes are out of scope and tracked separately.

## Background

Users reported a 2–3 second delay before typed text appeared, number fields that forced a `0` (no empty box), money fields with no visible currency ("Partner's take-home income" in particular), and Accounts cards that moved around as data was entered.

Root causes: every keystroke synchronously recomputed the projection, Monte Carlo, solver, scenarios and the ~1.5 s sensitivity grid in one blocking render; `NumberField` was a controlled `type="number"` input that re-rendered `0` whenever the value was cleared; and `listOwnedAccounts` regroups accounts by owner, so changing an owner moved the card.

## Acceptance Criteria

1. Typed text echoes immediately. Results (headline, chart, insights, solver, scenarios) are derived from a deferred copy of the plan (`useDeferredValue`) so they never block input; `<main>` carries `aria-busy` while they lag.
2. The sensitivity grid (age table and stress rows) recomputes only after 700 ms without edits, and runs as small jobs (one macrotask each, `useStagedResult`) so no single task blocks the main thread. Measured in a production build: longest main-thread task ~80 ms while typing and recomputing (was ~1.5 s per recompute); keystroke-to-frame ~80–220 ms.
3. The plan is persisted to `localStorage` 300 ms after the last edit (first render is saved immediately), and flushed on `pagehide`, when the tab is hidden and on unmount.
4. Number fields (`NumberField`, `PercentField`) may be empty while editing; empty or incomplete text (`""`, `-`, `.`) counts as `0`. No leading zero is forced (`05` becomes `5`). The field is selected on focus so typing replaces the value.
5. Decimals are accepted; a minus sign only when the field's `min` is unset or negative. Non-numeric characters are ignored.
6. Thousands separators are shown only while the field is not focused, so the caret never jumps. ArrowUp/ArrowDown step by `step`, clamped to `min`/`max`.
7. Every money field shows its currency symbol (prefix) and ISO code (suffix) from the account/amount's own currency. Partner take-home income has its own currency selector (GBP/USD).
8. Accounts cards keep the order in which they were first shown: reassigning an owner, which moves an account between plan lists, does not reorder them; new accounts append. The tax-consideration note's space is reserved so card height does not change with the account type.

## UI / UX

`NumberField` takes an optional `currency` prop; symbols come from `currencySymbol()` in `src/lib/formatting.ts`. The input is `type="text" inputMode="decimal"` so a blank value is possible. Helpers live in `src/lib/number-input.ts` and `src/lib/stable-order.ts` (pure, unit-tested).

## Out of scope

Reordering the page, merging the "you"/partner fields, and live (while-typing) thousands grouping.
