/**
 * Off-by-default flags for engines in `src/lib/` that have no UI yet. Each is on only when its
 * `NEXT_PUBLIC_FF_*` env value is exactly "true". The UI features that used to be flagged
 * (headline, household, tax-aware solver, survivor case, dual currency, scenarios, sensitivity)
 * are unconditional and have no flag.
 */

/** Wrapper tax / gross-to-net withdrawal UI is hidden unless NEXT_PUBLIC_FF_WRAPPER_TAX is "true". */
export function isWrapperTaxEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_WRAPPER_TAX,
): boolean {
  return value === "true";
}

/** Foreign tax credit / residual US tax modelling is hidden unless NEXT_PUBLIC_FF_FOREIGN_TAX_CREDIT is "true". */
export function isForeignTaxCreditEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_FOREIGN_TAX_CREDIT,
): boolean {
  return value === "true";
}

/** State Pension and Social Security income estimators UI is hidden unless NEXT_PUBLIC_FF_STATE_BENEFITS is "true". */
export function isStateBenefitsEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_STATE_BENEFITS,
): boolean {
  return value === "true";
}

/** Income growth and employer pension contribution modelling is hidden unless NEXT_PUBLIC_FF_INCOME_GROWTH is "true". */
export function isIncomeGrowthEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_INCOME_GROWTH,
): boolean {
  return value === "true";
}

/** Withdrawal-order comparison UI is hidden unless NEXT_PUBLIC_FF_WITHDRAWAL_ORDER is "true". */
export function isWithdrawalOrderEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_WITHDRAWAL_ORDER,
): boolean {
  return value === "true";
}

/** Correlated Monte Carlo (inflation, FX, longevity) UI is hidden unless NEXT_PUBLIC_FF_CORRELATED_MONTE_CARLO is "true". */
export function isCorrelatedMonteCarloEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_CORRELATED_MONTE_CARLO,
): boolean {
  return value === "true";
}
