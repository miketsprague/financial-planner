# Project Memory

Significant decisions, hard-won lessons, and rejected approaches. Written for future agents
and developers who were not present when the decision was made.

---

## Income replacement ratio: make it configurable from the start

**Context:** The initial projection engine hardcoded `2/3` as the retirement income
replacement ratio inside `computeAnnualWithdrawal()`. This was identified as a bug — it is
a material planning assumption that varies by household.

**Decision:** Move the ratio into `Assumptions.incomeReplacementRatio` with a UK default of
`2 / 3`. Pass it explicitly into
`computeAnnualWithdrawal(annualIncome, statePension, incomeReplacementRatio)`.

**Migration strategy:** `deserializePlans()` spreads `UK_DEFAULTS` before the stored
assumptions object. Any saved plan missing a newer field automatically inherits the current
UK default. This is the established pattern for all future additions to `Assumptions` —
always add the field to `UK_DEFAULTS` at the same time as the type.

**Lesson:** Every numeric constant in `Assumptions` that a user might reasonably want to
change should be a named field in `UK_DEFAULTS`, not a literal in a calculation function.
When adding a new `Assumptions` field, simultaneously add it to `UK_DEFAULTS` (so
`deserializePlans` migration works) and add a test that restores the default for a legacy
plan missing the field.

**Refs:** `specs/configurable-income-replacement-ratio.spec.md`, PR #50.

---

## UK-defaults-as-migration pattern

**Context:** As `Assumptions` grows, saved plans in `localStorage` will not have newer
fields. We need a safe upgrade path without a formal migration version scheme.

**Decision:** `deserializePlans()` always does `{ ...UK_DEFAULTS, ...plan.assumptions }`,
so any missing field falls back to the UK default. This is safe as long as UK defaults are
sensible (not zero or null) for every field.

**Caveat:** Changing a UK default in `defaults.ts` will silently "upgrade" any plan that
never explicitly set that field. Document default changes clearly in commit messages.

**Alternative rejected:** A versioned migration function (e.g. `migratePlan(v1Plan) → v2Plan`)
was considered but deemed over-engineered for a client-side localStorage app at this stage.
Revisit if the Assumptions schema diverges significantly between locales.

---

## Static export chosen over server-side rendering

**Context:** Initial framework setup. Considered full Next.js SSR on Vercel.

**Decision:** Static export (`output: "export"`) to GitHub Pages. No server, no database,
no account linking.

**Reason:** Privacy-first; all data stays in the browser. Zero hosting cost. Simpler
security surface.

---

## Keep expensive recomputation off the keystroke path

**Context:** Issue #139 — typing took 2–3 s to show. Profiling the static build showed every
keystroke triggered projection + Monte Carlo + solver + scenarios + a ~1.5 s sensitivity grid in
one blocking render.

**Decision:** Inputs echo from local state; results use `useDeferredValue(plan)`; the sensitivity
grid is debounced (700 ms) and run as staged jobs (`useStagedResult`) so no task exceeds ~80 ms;
persistence is debounced (300 ms) and flushed on `pagehide`. Number fields are `type="text"
inputMode="decimal"` so they can be blank (counted as 0) with no forced leading zero.

**Caveat:** `useDeferredValue` cannot interrupt a single long synchronous calculation — any new
heavy calculation must be chunked or debounced, not just deferred. Account cards keep first-seen
order (`stable-order.ts`) because `listOwnedAccounts` regroups by owner.

## Core consolidation (issue #138)

**Decision:** Every plan is a household (`Plan.household` required, `partner` optional) and the
household engine is the only projection/Monte Carlo/solver path; a solo plan uses an internal
no-income stand-in partner so its numbers equal the old single-person ones. `tax-aware-solver` is
the only user-facing solver (`required-portfolio` stays as its pre-tax primitive). The six UI flags
were removed; `feature-flags.ts` keeps only engine flags. Old saves (schema v1/v2 without a
household) are upgraded by `normalizePlan` on load; the profile US-person flag seeds the household.

**Caveat:** A solo US person is still compared on MFJ vs MFS brackets (`AppliedFilingStatus` has no
"single"), a pre-existing simplification kept to leave headline numbers unchanged.
