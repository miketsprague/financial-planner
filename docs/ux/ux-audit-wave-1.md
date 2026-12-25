# UX audit — wave 1

> Audited at `main` @ `00adf5d` (after #117). Method: read `src/components`, `src/app`, `specs/`,
> `docs/`, and every `src/lib` engine; built the static export with
> `NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO=true` and walked it in headless Chrome at 1280×900 and
> 390×844 against the built-in example plan. Screenshots are in `docs/ux/screenshots/`.
> Docs only; no code changed. Educational-tool caveats apply to every figure below.

## Brief

Owner question: does the UX make sense for our goals, and does it handle a **joint household**
(Mike + wife) well?

Goals: both spouses are US-UK dual citizens living in the UK (so both are US persons). The app must
answer **"what is our number to retire?"** and let them **model and compare scenarios**, with
**MFJ vs MFS** (lower tax shown) in the picture.

## Verdict

**The UX does not yet serve this goal.** The shipped UI is a polished, accessible _single-person_
planner. Almost everything the household needs exists as tested engines in `src/lib/`, but only one
engine ("Your number") has any UI, and it is **hidden by default and household-blind**. A couple
using the deployed site today sees a single-person dashboard with no way to enter a spouse, no
number, no scenarios and no tax.

| Goal                                   | Engine exists?                                                              | Reachable in UI?                         |
| -------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------- |
| "Our number"                           | Yes (`required-portfolio`), single-person                                   | Only behind a flag; no household; no tax |
| Two people, own ages/accounts/benefits | Yes (`household`)                                                           | No                                       |
| Survivor case                          | Yes (`household`, `correlated-monte-carlo`)                                 | No                                       |
| MFJ vs MFS                             | Yes (`us-federal-tax.compareMarriedFilingStatuses`)                         | No                                       |
| Scenario compare / what-ifs            | Yes (`scenarios`)                                                           | No                                       |
| Earliest retirement age / sensitivity  | Yes (`retirement-sensitivity`)                                              | No                                       |
| UK vs US tax, FTC, wrappers            | Yes (`income-tax`, `foreign-tax-credit`, `wrapper-tax`, `withdrawal-order`) | No                                       |

![Desktop dashboard with the Your number flag on](screenshots/desktop-top.png)

## Severity scale

- **P0** — blocks the stated goal or can mislead the user into a wrong decision.
- **P1** — major gap or trust problem; fix soon after P0.
- **P2** — meaningful polish or consistency issue.
- **P3** — minor.

## Findings summary

| #   | Sev | Finding                                                                         |
| --- | --- | ------------------------------------------------------------------------------- |
| F1  | P0  | "Your number" is off by default and absent from the deployed site               |
| F2  | P0  | No household UI; a household plan is silently ignored by every screen           |
| F3  | P0  | "Your number" is pre-tax, and the card says so only in small print              |
| F4  | P1  | Conflicting headline figures: nominal vs today's money, 32% vs 90%              |
| F5  | P1  | No scenario comparison in the UI                                                |
| F6  | P1  | No MFJ/MFS, filing status, citizenship or tax-residency inputs                  |
| F7  | P1  | Accounts have no owner, tax year or wrapper-aware treatment                     |
| F8  | P1  | Survivor case has no UI and no framing in "the number"                          |
| F9  | P1  | UK vs US dual view is a single currency toggle; no US-lens figures              |
| F10 | P1  | Unverified/illustrative assumptions are not surfaced where numbers are shown    |
| F11 | P2  | Page is a long form first, answer second; no guided flow or section navigation  |
| F12 | P2  | Inconsistent real-terms maths between cards; separate UK/US inflation has no UI |
| F13 | P2  | Mobile: usable but very long; touch targets and hover-only tooltips             |
| F14 | P2  | en-US locale absent; UK-only copy for a dual audience                           |
| F15 | P3  | Accessibility is good; remaining small gaps                                     |

---

## Detailed findings

### F1 — "Your number" is off by default and absent from the deployed site (P0)

**Evidence.** `src/app/page.tsx` renders `YourNumberCard` only when `useRequiredPortfolioFlag()` is
true, which requires `NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO=true` at build time or a
`localStorage` key `fp.flags.requiredPortfolio`. No workflow in `.github/workflows/` sets any
`NEXT_PUBLIC_FF_*` variable, so the GitHub Pages build never shows it. Even with the flag on, the
card sits _under_ the five-tile dashboard and is the second thing on the page, not the first.

**Impact.** The headline goal of the product is invisible to a normal visitor. The `localStorage`
override is undiscoverable.

**Recommendation.**

- Make "Your number" the hero of the page (top, above the generic metric tiles) and ship it on by
  default once F3/F4 are fixed. Keep the flag only as a kill switch, or remove it.
- Fold the tile row into the same hero: _"Your number £X · you have £Y · gap £Z · chance of success
  N%"_.
- If flags stay, add a visible "Labs" toggle in the UI rather than an env/localStorage key.

**Suggested issues.**

- `feat(dashboard): promote "Your number" to the page hero and enable by default`
- `chore(flags): decide the lifecycle of NEXT_PUBLIC_FF_* flags and expose a Labs toggle`

### F2 — No household UI; household plans are silently ignored (P0)

**Evidence.** `Plan.household` exists (`src/types`), is validated and persisted
(`plan-storage.ts`, schema v2) and is projected by `projectHousehold` (`household.ts`). Nothing in
`src/components`, `src/hooks` or `src/app` reads it: `useProjection`, `computeInsights`,
`solveRequiredPortfolio`, the chart and the metrics all use only the top-level person. `isHouseholdEnabled`
has no callers outside tests.

**Impact.**

- A couple cannot enter the second person at all.
- Worse, a JSON file containing a household imports successfully, but the UI then shows
  single-person numbers with no warning. The user believes both people are modelled.
- The example plan names "Joint cash savings" and `Profile` has one age, so a couple must
  hand-merge two lives into one profile, which is wrong for retirement dates and survivor logic.

**Recommendation.**

- Add a "Who is in the plan?" step: _Just me / Me and a partner_. For a partner, collect name, age,
  planned retirement age, planning age, employment, take-home income, accounts and benefits
  (the `HouseholdMember` shape already covers this).
- Until the UI ships, show a blocking banner when `plan.household` exists but household mode is
  off ("This plan includes a partner, which this version cannot display yet").
- Route `useProjection`, insights, chart, Monte Carlo and the solver through a household-aware
  facade so a household plan always yields household numbers.

**Suggested issues.**

- `feat(household): partner profile, accounts and benefits editor`
- `feat(household): make projection, insights and chart household-aware`
- `fix(storage): warn when an imported plan has a household the UI cannot show`

### F3 — "Your number" is pre-tax; the warning is small print (P0)

**Evidence.** `required-portfolio.ts`: "Tax is not modelled". The card's only warning is a
`text-xs` line at the bottom: _"Tax is not yet modelled: figures are before income tax, capital
gains tax and any pension tax rules."_ (see screenshot above). The example plan holds a 401(k),
Roth IRA, UK pension and ISA with very different tax treatments.

**Impact.** For a US-UK couple the tax drag is the central question: UK income tax on SIPP/401(k)
drawdown, US tax on UK wrappers (ISA gains are US-taxable), FTC mismatches, MFJ vs MFS. A pre-tax
£952k presented in 36px type invites false confidence; retirement spending is also ambiguous
(net spend or gross income needed?).

**Recommendation.**

- Short term: label the figure "before tax" _next to the number_, in the same visual weight, and
  state whether the spending input is net (after tax) or gross.
- Medium term: wire `income-tax`, `us-federal-tax`, `wrapper-tax` and `foreign-tax-credit` into the
  solver so the number is "net spending covered after UK + US tax", with a pre-tax toggle for
  comparison.

**Suggested issues.**

- `fix(your-number): show "before tax" label beside the headline number`
- `feat(required-portfolio): solve on a net-of-tax basis using wrapper tax + FTC`

### F4 — Conflicting headline figures (P1)

**Evidence** (example plan, 1280px screenshot above):

| Where            | Label                              | Value  | Basis         |
| ---------------- | ---------------------------------- | ------ | ------------- |
| Dashboard tile   | Projected balance at retirement    | £1.02m | nominal       |
| Your number card | Projected balance at retirement    | £484k  | today's money |
| Dashboard tile   | Plan success probability           | 32%    | full plan     |
| Your number card | Chance of success _at this number_ | 90%    | solved target |

The same label shows two values 2× apart with no unit on either, and a red 32% sits above a "90%"
that is the _target_, not the plan.

**Impact.** First-time users will not know which is "right" or why. This undermines trust in the
single most important screen.

**Recommendation.**

- Show real (today's money) as the default everywhere on the dashboard, with nominal as an
  explicit secondary. Suffix every figure with "(today's money)" or "(nominal)".
- Rename: "Projected balance at retirement" → "You are on track for" ; "Chance of success at this
  number" → "Chance of success if you hit this number"; add "Chance of success on your current plan
  (32%)" next to it.
- Add a one-sentence verdict: _"You are £467k short. At your current plan you have a 32% chance
  of not running out; 90% needs £952k."_

**Suggested issues.**

- `fix(dashboard): unify real/nominal basis and label every headline figure`
- `feat(your-number): add plain-English verdict line`

### F5 — No scenario comparison in the UI (P1)

**Evidence.** `scenarios.ts` provides presets (retire earlier/later, GBP −15% vs USD, move to the US,
Social Security claim age), `compareScenarios`, clone/rename and a versioned
export/import (`MAX_SCENARIOS = 6`). `isScenariosEnabled` is unused by components.
`retirement-sensitivity.ts` (earliest-age table, spending/return/FX sensitivity) is likewise
engine-only.

**Impact.** "Model and compare scenarios" is half of the stated goal and has no entry point. Users
can only overwrite their one plan and lose the previous numbers.

**Recommendation.** A "Compare" view: baseline plus up to 6 named scenario cards, each showing
number, success %, gap, and delta vs baseline; preset chips ("Retire 2 years later", "£ falls
15%", "Move to the US", "Claim Social Security at 70"; spending ±10% is available via
the sensitivity engine); a side-by-side chart; and the earliest
retirement age table. Persist scenarios in `localStorage` alongside the plan.

**Suggested issues.**

- `feat(scenarios): comparison view with presets and baseline deltas`
- `feat(retirement): earliest-retirement-age table and sensitivity panel`
- `feat(scenarios): persist scenarios locally and export/import`

### F6 — No MFJ/MFS, filing status, citizenship or residency inputs (P1)

**Evidence.** `compareMarriedFilingStatuses` returns both MFJ and MFS totals and the lower, but
there is no UI and `Plan` has no field for US-person status, filing status election, state of
last US residence or UK residence/domicile status. `yearsUKResident` feeds only an IHT
milestone paragraph in `CrossBorderGuide`. MFS bracket figures are flagged unverified
(`usesUnverifiedFigures`, `tax-config.ts`).

**Impact.** The owner explicitly wants "MFJ vs MFS, lower tax shown". It is not reachable, and
nothing in the data model records that both spouses are US persons. MFJ vs MFS is also not just a
US-tax question: it changes the FTC and NIIT thresholds, and (for a non-US-person spouse) would
change the model entirely.

**Recommendation.**

- Add per-person `usPerson` / `ukTaxResident` flags and a household filing election
  (_auto: show lower_ / MFJ / MFS) in the Household step.
- Show an MFJ-vs-MFS card: tax each way, the lower, the saving, and a "uses unverified MFS
  brackets" badge when applicable.
- Surface this in retirement years (drawdown, State Pension, Social Security) and pre-retirement
  (earned income).

**Suggested issues.**

- `feat(types): per-person US-person/UK-residency flags and filing election`
- `feat(tax): MFJ vs MFS comparison card (lower tax shown)`

### F7 — Accounts have no owner, wrapper rules or tax-year context (P1)

**Evidence.** `Account` has no owner field; ownership is implied by position in
`plan.accounts`, `household.partner.accounts` or `household.jointAccounts`. The accounts form
(see mobile screenshot) offers eleven types, a currency, balance, contribution and one expected
return per account. Cross-border notes are generic amber paragraphs
("Pension treatment differs…") repeated on every retirement-type account.

**Impact.**

- No way to say "this ISA is Mike's, that one is hers, the GIA is joint" in the UI.
- ISAs and SIPPs have UK allowances and access ages; 401(k)/IRA have RMDs and early-withdrawal
  rules; Roth is tax-free; UK GIA and ISAs are US-taxable (PFIC risk for non-US funds). The
  planner treats them as undifferentiated pots, which is exactly what `wrapper-tax.ts` and
  `withdrawal-order.ts` were built to fix.
- Repeating identical amber warnings adds noise and no insight.

**Recommendation.**

- Add an **Owner** selector (Me / Partner / Joint) to every account row, grouped visually by owner.
- Replace repeated generic notes with one summary per owner and wrapper, linking to the guide.
- Wire `wrapper-tax` and `withdrawal-order` as a "How should we draw down?" view that compares
  strategies and surfaces the existing warnings (access ages, RMD, PFIC).

**Suggested issues.**

- `feat(accounts): owner field and grouping by person`
- `feat(withdrawal-order): strategy comparison panel with warnings`
- `refactor(accounts): consolidate repeated cross-border notes`

### F8 — Survivor case has no UI and no framing (P1)

**Evidence.** `household.ts` has `survivorSpendingRatio` (default 0.7) and benefit-transfer rules;
`correlated-monte-carlo.ts` has joint-life mortality. Neither is exposed, so the plan always
assumes both people live to their own planning age.

**Impact.** For a couple the survivor years are often the binding constraint (one State Pension
and one Social Security stream lost, tax filing status changes from MFJ to single after the
death year, UK allowances halve). It must not be an afterthought.

**Recommendation.**

- A "What if one of us dies early?" toggle/scenario on the household view with a spending-ratio
  slider (default 70%) and a visible age at which the first death is assumed.
- Mention the survivor result in the "Your number" verdict (_"Your number holds if both of you
  reach 95; if one of you dies at 80 the survivor is fine/short by £X"_).
- Show filing-status change (MFJ → single) in tax once F6 lands.

**Suggested issues.**

- `feat(household): survivor scenario control and result summary`
- `feat(your-number): include joint-life/survivor outcome`

### F9 — UK vs US dual view is a single currency toggle (P1)

**Evidence.** The only UK/US control is `Profile.reportingCurrency` (GBP/USD), plus per-account
and per-cash-flow currency and a user-supplied `gbpPerUsd`. There is no US-lens view (US tax
liability, FEIE/FTC, FBAR/FATCA flags beyond one paragraph in the guide), no USD figure alongside
the GBP number, and no FX shown on the dashboard. `Assumptions.usInflationRate` and
`separateInflationPaths` have no UI.

**Impact.** The owner lives in the UK but is taxed by both countries. They need to see the number
in £ (spending currency) and in $ (what US returns and treaty positions are measured in) and to
understand FX exposure of USD-denominated assets.

**Recommendation.**

- Show the headline as "£952k (≈ $1.2m at 0.79 £/$)" with the FX rate visible and editable.
- Add a UK/US lens switch for the tax summary (UK view: income tax, NI, CGT; US view: federal tax,
  NIIT, FTC).
- Expose separate UK/US inflation and `usdSpendingShare`-style FX exposure (the correlated MC
  already models both).

**Suggested issues.**

- `feat(dashboard): dual-currency headline with visible FX assumption`
- `feat(assumptions): separate UK and US inflation and USD spending share`
- `feat(tax): UK/US lens for the tax summary`

### F10 — Unverified assumptions are not surfaced where numbers are shown (P1)

**Evidence.** The engines are scrupulous: `tax-config.ts` tags every table `verified` /
`secondary` / `unverified`, results carry `usesUnverifiedFigures`, and
`STATE_BENEFIT_ASSUMPTIONS`, `FTC_ASSUMPTIONS`, `WITHDRAWAL_ORDER_ASSUMPTIONS` list open
questions (e.g. whether the US also taxes the UK State Pension for a US citizen — "OPEN
QUESTION" in `docs/research`). Illustrative correlations and mortality in
`correlated-monte-carlo.ts` are marked UNVERIFIED. None of this reaches the UI; the one live
card shows only the generic disclaimer.

**Impact.** When these engines are wired up, users would see precise-looking numbers with
caveats buried in source comments. Trust and compliance risk for a tool giving tax-adjacent
output.

**Recommendation.**

- A shared `AssumptionsDisclosure` component driven by those arrays: "What this number assumes"
  (expandable) on every output card, with a visible **Unverified** badge when any input is
  `unverified`/`secondary`, and the source tax year ("UK 2026/27, US 2026").
- Make the `assumptions` strings part of the locale layer.
- Never render a US/UK tax figure without its tax-year label.

**Suggested issues.**

- `feat(ui): AssumptionsDisclosure with verified/secondary/unverified badges`
- `feat(ui): show tax year and source on every tax-derived figure`

### F11 — Long form first, answer second; no guided flow (P2)

**Evidence.** The page is one scroll: metrics, number, chart, insights, then profile → cash flow →
accounts → goals → benefits → assumptions → guide → data (13 `h2` sections, ~70 inputs on the
example plan). No in-page navigation, no summary of what is "complete", no onboarding. The
`Disclaimer` is a footer.

**Impact.** A couple entering two people's data would scroll a very long page with the result
far from the inputs, losing the feedback loop. Hard to know what to fill in first.

**Recommendation.**

- A 4-step flow (**About you → Money → Retirement → Result**) with a sticky result bar (number
  and gap) that updates as inputs change; or at minimum a sticky section nav.
- Inline per-field provenance for the defaults ("example value — replace with yours").
- First-run banner: "This is an example plan; edit it or clear it".

**Suggested issues.**

- `feat(layout): sticky result bar and section navigation`
- `feat(onboarding): guided steps and example-plan banner`

### F12 — Inconsistent real-terms maths between cards; no UI for separate inflation (P2)

**Evidence.** `page.tsx` passes `todaysMoneyInflationRate(assumptions, reportingCurrency)` to
`ProjectionChart`, but `YourNumberCard` deflates with `plan.assumptions.inflationRate` directly
(`todaysMoneyValue(balanceAtRetirement, plan.assumptions.inflationRate, …)`). Today they agree
because `separateInflationPaths` is off and cannot be turned on in the UI; they will diverge
as soon as it can (e.g. USD reporting with a different US CPI).

**Recommendation.** One shared real/nominal helper for every card, covered by a test that fails
when two cards disagree for the same plan; then expose the separate-paths setting.

**Suggested issue.** `fix(your-number): use todaysMoneyInflationRate so cards stay consistent`

### F13 — Mobile is usable but long; touch targets and tooltips (P2)

**Evidence** (390px): no horizontal overflow (`scrollWidth` 390), single-column stacking works,
form controls are comfortably large. But the five metric tiles each take a full-width row so the
number is pushed down the screen, and the accounts section is ~2,500px tall for five accounts
(see `screenshots/mobile-accounts.png`). Two interactive elements are shorter than 44px. The
`Tooltip` shows on hover/focus only, so touch users cannot read hints that are not also in the
label.

![Mobile top of page](screenshots/mobile-top.png)

**Recommendation.**

- Make the hero number the first thing on mobile; collapse metric tiles into a 2-column grid.
- Collapse each account to a summary row (name, owner, balance) that expands to edit.
- Make hints tap-accessible or always-visible help text.

**Suggested issues.**

- `feat(mobile): hero-first layout and 2-column tiles`
- `feat(accounts): collapsible account rows`
- `fix(ui): tap-accessible hints in place of hover-only tooltips`

### F14 — en-US locale absent; UK-only copy (P2)

**Evidence.** `src/locales/` contains only `en-GB`; `getLocaleStrings` falls back to GB. The
roadmap lists en-US copy as "next". The app subtitle says "US–UK cross-border planning" but the
copy is UK English ("pot", "drawdown") throughout.

**Impact.** Low for the owners (UK-resident), but the product pitch is dual-citizen, and US terms
(401(k), IRA, RMD, FTC, MFJ) appear unexplained.

**Recommendation.** Ship a glossary tooltip/popover for US/UK terms; en-US copy can wait. Link
`docs/glossary.md` terms into the UI.

**Suggested issue.** `feat(ui): inline glossary for US/UK terms (401(k), RMD, FTC, MFJ, ISA, SIPP)`

### F15 — Accessibility baseline is good; small gaps (P3)

**Evidence.** Skip link present; every visible input has a programmatic label (the only
unlabeled form control is the intentionally hidden `type=file` input); `role="alert"` on
validation; chart has a text summary; confirm dialogs; dark-mode classes; a11y checks in tests.

**Gaps.** Colour-only success signalling on the 32% tile (amber vs black), no live-region
announcement when the number changes, and chart colours/contrast are untested for colour
blindness.

**Suggested issue.** `fix(a11y): announce result changes and add non-colour cues to status`

---

## What is working well

- Fast, private, static; clear privacy badge and educational disclaimer.
- Accessible, responsive layout with no overflow at 390px.
- Chart: nominal/today's-money toggle, text summary, Monte Carlo bands.
- Engines are pure, sourced and unusually honest about uncertainty (`verifiedStatus`,
  `usesUnverifiedFigures`, assumptions lists).
- Local-only persistence with versioned import/export (v1→v2 migration for household).

## Engine wiring priority

Ordered by value to a US-UK couple asking "what is our number?":

1. **Household** (`household.ts`) — prerequisite for everything else; F2, F8.
2. **Required portfolio** (already has UI) — fix F1/F3/F4, then make it household-aware and
   tax-aware.
3. **Tax stack** (`income-tax.ts`, `us-federal-tax.ts` incl. MFJ/MFS, `foreign-tax-credit.ts`,
   `wrapper-tax.ts`) — turns the pre-tax number into a net one; F3, F6.
4. **Scenarios + retirement sensitivity** (`scenarios.ts`, `retirement-sensitivity.ts`) — the
   second stated goal; F5. Cheap to build once the household facade exists.
5. **State benefits** (`state-benefits.ts`) — replaces hand-typed benefit amounts with
   estimates; important because two State Pensions and two Social Security streams are a large
   part of a couple's income.
6. **Withdrawal order** (`withdrawal-order.ts`) — high value but depends on 3 and owner-aware
   accounts (F7).
7. **Correlated Monte Carlo** (`correlated-monte-carlo.ts`) — replaces the simple MC; improves
   survivor/FX realism but its inputs are illustrative (unverified), so it should come last and be
   clearly labelled.
8. **Income growth** (`income-growth.ts`) — useful, lowest priority for the "number" question.

## Suggested delivery order

| Wave | Theme                              | Issues                                                   |
| ---- | ---------------------------------- | -------------------------------------------------------- |
| 2a   | Make the answer visible and honest | F1, F4, F12, F3 (label only), F10 (disclosure component) |
| 2b   | Household                          | F2, F7 (owner), F8, F6 (types)                           |
| 2c   | Tax-aware number                   | F3 (net solver), F6 (MFJ/MFS card), F9                   |
| 2d   | Scenarios                          | F5                                                       |
| 3    | Polish                             | F11, F13, F14, F15                                       |

## Suggested issue titles (consolidated)

1. `feat(dashboard): promote "Your number" to the page hero and enable by default`
2. `fix(dashboard): unify real/nominal basis and label every headline figure`
3. `fix(your-number): show "before tax" label beside the headline number`
4. `fix(your-number): use todaysMoneyInflationRate so cards stay consistent`
5. `feat(ui): AssumptionsDisclosure with verified/secondary/unverified badges`
6. `feat(household): partner profile, accounts and benefits editor`
7. `feat(household): make projection, insights and chart household-aware`
8. `fix(storage): warn when an imported plan has a household the UI cannot show`
9. `feat(accounts): owner field and grouping by person`
10. `feat(household): survivor scenario control and result summary`
11. `feat(types): per-person US-person/UK-residency flags and filing election`
12. `feat(tax): MFJ vs MFS comparison card (lower tax shown)`
13. `feat(required-portfolio): solve on a net-of-tax basis using wrapper tax + FTC`
14. `feat(scenarios): comparison view with presets and baseline deltas`
15. `feat(retirement): earliest-retirement-age table and sensitivity panel`
16. `feat(dashboard): dual-currency headline with visible FX assumption`
17. `feat(assumptions): separate UK and US inflation and USD spending share`
18. `feat(withdrawal-order): strategy comparison panel with warnings`
19. `feat(layout): sticky result bar and section navigation`
20. `feat(mobile): hero-first layout and collapsible account rows`
21. `feat(ui): inline glossary for US/UK terms`
22. `fix(a11y): announce result changes and add non-colour cues to status`

## Limitations of this audit

- Walked only the shipped UI at its defaults plus the "Your number" flag; the other engines are
  assessed from code and specs because they have no UI.
- Single browser (headless Chrome), static build served locally; no screen-reader or real-device
  testing.
- Tax and treaty figures were not independently re-verified; see `docs/research/` and the
  `verifiedStatus` tags in `src/lib/tax-config.ts`.
- Numbers quoted are from the built-in example plan, not the owners' data.
