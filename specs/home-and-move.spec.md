# Home and move

Implements issue #140 (wave 5). Generic building blocks, no wizard.

## Behaviour

1. **Home.** `Plan.home?` is one property: value, currency, real growth (default 1% above inflation) and an optional `mortgage` (balance, fixed nominal rate, years left, repayment or interest-only). Home equity is excluded from the investable pot unless `countEquityAtRetirement` is set, which adds a sale at the household retirement age (2% costs) if a home is still held.
2. **Mortgage.** Payments are simulated monthly (12 per year) and count as spending until the loan ends. Users leave mortgage payments out of their spending figure. An interest-only balance is repaid from the pot as a lump when the term ends. FX gain/loss on a mortgage is ignored.
3. **Life events.** `Plan.lifeEvents?` is a list of `sell-home` and `buy-home` events, each dated by the primary person's `age`. They fall at the start of that age-year; sells are processed before buys. Amounts are in today's money and inflated to the event date. A sale releases `value - selling costs - mortgage balance`; a purchase costs `price + SDLT + purchase costs - new mortgage`. The net lump flows through the normal cash-flow allocation: a surplus is added to the pot, a shortfall is drawn proportionally from all accounts (no wrapper tax; first-order).
4. **Warnings.** A buy while a home is owned, a sell with no home, or an event dated before the current age is ignored and a warning is shown.
5. **Tax.** SDLT (England/NI standard main-residence rates from 1 April 2025: nil to £125k, then 2% / 5% / 10% / 12% at £250k / £925k / £1.5m) is applied to GBP purchases from `UK_SDLT_2026_27` in `tax-config.ts` (status: secondary). No UK CGT on a main home. US home-sale treatment is a single disclosure line ("Confirm with your advisor"); USD purchases get no SDLT. First-time-buyer relief, surcharges, LBTT and LTT are not modelled.
6. **Solver and Monte Carlo.** Mortgage payments and running-cost changes are spending, so the tax-aware solver, survivor case and Monte Carlo all see them. Pre-retirement lumps change the projected pot and chance of success; the pot needed changes only through post-retirement flows.
7. **Scenarios.** Scenarios are plan snapshots, so events travel with them. The preset `stay-put` (shown only when events exist) clears `lifeEvents`, giving a with-versus-without-move comparison of pot needed, on track and chance of success. The chart shows a "Home move" marker at event ages.
8. **UI.** A "Home" card sits after Accounts and before Goals. Default-on, no flag. Events are entered as "N years from now" (age-only storage; no year input).
9. **Saved plans.** Schema v4 adds optional `home` and `lifeEvents`. v1–v3 saves load unchanged; versions above 4 are rejected.

## Limitations

Single home; no rental, no partial sales; fixed-rate mortgages; pension access age ignored for lumps.

## Worked example (inflation 0, volatility 0)

Flat £750k (2% growth, 0 inflation), mortgage £400k at 4.5% over 25 years, repayment; sell and buy after 5 years; new mortgage £500k.

- Payment: £2,223.33/month (£26,679.96/year). Balance after 60 payments: £351,431.61.
- Sale: 750,000 × 1.02^5 = £828,060.60; less 2% costs = £811,499.39; less balance = **£460,067.78**.
- Purchase £1m: SDLT = 125k–250k at 2% (£2,500) + 250k–925k at 5% (£33,750) + 925k–1m at 10% (£7,500) = **£43,750**; plus £5,000 costs; less £500k mortgage = **£548,750**.
- Net lump in move year: 460,067.78 − 548,750 = **−£88,682.22**. With no new mortgage: **−£588,682.22**.
- New mortgage £500k: £2,779.16/month (£33,349.95/year); balance after 12 payments £488,923.45.

Tests: `src/lib/home.test.ts` (fixture, SDLT bands), `home-edit.test.ts`, `plan-storage.test.ts` (v3 → v4), `scenarios.test.ts`, component tests for the Home card and stay-put preset.
