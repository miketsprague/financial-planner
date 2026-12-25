/** Dashboard "Your number" card; off unless explicitly enabled. */
export const REQUIRED_PORTFOLIO_FLAG = {
  env: "NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO",
  storageKey: "fp.flags.requiredPortfolio",
} as const;

/** Two-person household editor in the main UI; on by default, off when explicitly "false". */
export const HOUSEHOLD_UI_FLAG = {
  env: "NEXT_PUBLIC_FF_HOUSEHOLD_UI",
  storageKey: "fp.flags.householdUi",
} as const;

/** Survivor case ("what if one of us dies?") on the dashboard; on by default, off when explicitly "false". */
export const SURVIVOR_CASE_FLAG = {
  env: "NEXT_PUBLIC_FF_SURVIVOR_CASE",
  storageKey: "fp.flags.survivorCase",
} as const;

/** Dual £/$ headline with a visible, editable FX rate; on by default, off when explicitly "false". */
export const DUAL_CURRENCY_HEADLINE_FLAG = {
  env: "NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE",
  storageKey: "fp.flags.dualCurrencyHeadline",
} as const;

/** Scenario comparison and retirement-age sensitivity panels in the main UI; off unless explicitly enabled. */
export const SCENARIOS_UI_FLAG = {
  env: "NEXT_PUBLIC_FF_SCENARIOS_UI",
  storageKey: "fp.flags.scenariosUi",
} as const;

/** Headline V2 "Your number" hero; on by default, off when explicitly "false". */
export const HEADLINE_V2_FLAG = {
  env: "NEXT_PUBLIC_FF_HEADLINE_V2",
  storageKey: "fp.flags.headlineV2",
} as const;

/** Tax-aware "Your number"; on by default, off when explicitly "false". */
export const TAX_AWARE_SOLVER_FLAG = {
  env: "NEXT_PUBLIC_FF_TAX_AWARE_SOLVER",
  storageKey: "fp.flags.taxAwareSolver",
} as const;

/**
 * Resolves a default-on flag. An explicit "true"/"false" in localStorage wins, then an explicit
 * "true"/"false" in the env var; anything else (unset, empty, unrecognised) leaves it on.
 */
export function resolveDefaultOnFlag(
  envValue: string | undefined,
  storedValue: string | null,
): boolean {
  if (storedValue === "true" || storedValue === "false")
    return storedValue === "true";
  return envValue !== "false";
}

/** A flag is on only when its env value or localStorage value is exactly "true". */
export function resolveFlag(
  envValue: string | undefined,
  storedValue: string | null,
): boolean {
  return envValue === "true" || storedValue === "true";
}

/** Two-person household UI is hidden unless NEXT_PUBLIC_FF_HOUSEHOLD is "true". */
export function isHouseholdEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_HOUSEHOLD,
): boolean {
  return value === "true";
}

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

/** State Pension / Social Security income estimators UI is hidden unless NEXT_PUBLIC_FF_STATE_BENEFITS is "true". */
export function isStateBenefitsEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_STATE_BENEFITS,
): boolean {
  return value === "true";
}

/** Income growth / employer pension contribution modelling is hidden unless NEXT_PUBLIC_FF_INCOME_GROWTH is "true". */
export function isIncomeGrowthEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_INCOME_GROWTH,
): boolean {
  return value === "true";
}

/** Scenario comparison UI is hidden unless NEXT_PUBLIC_FF_SCENARIOS is "true". */
export function isScenariosEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_SCENARIOS,
): boolean {
  return value === "true";
}

/** Withdrawal-order comparison UI is hidden unless NEXT_PUBLIC_FF_WITHDRAWAL_ORDER is "true". */
export function isWithdrawalOrderEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_WITHDRAWAL_ORDER,
): boolean {
  return value === "true";
}

/** Earliest-retirement-age table and sensitivity panels are hidden unless NEXT_PUBLIC_FF_RETIREMENT_SENSITIVITY is "true". */
export function isRetirementSensitivityEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_RETIREMENT_SENSITIVITY,
): boolean {
  return value === "true";
}

/** Correlated Monte Carlo (inflation, FX, longevity) UI is hidden unless NEXT_PUBLIC_FF_CORRELATED_MONTE_CARLO is "true". */
export function isCorrelatedMonteCarloEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_CORRELATED_MONTE_CARLO,
): boolean {
  return value === "true";
}

/**
 * Headline V2 (UX wave 2B) is on unless NEXT_PUBLIC_FF_HEADLINE_V2 is "false". It leads the page
 * with a "Your number" hero (regardless of NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO) on one consistent
 * today's-money basis with a nominal toggle, a prominent pre-tax caveat and an unverified-assumptions
 * disclosure.
 */
export function isHeadlineV2Enabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_HEADLINE_V2,
): boolean {
  return resolveDefaultOnFlag(value, null);
}

/**
 * Tax-aware "Your number" is on unless NEXT_PUBLIC_FF_TAX_AWARE_SOLVER is "false". With the headline
 * V2 hero, the headline pot funds retirement spending after UK/US tax, honours the household's
 * MFJ/MFS election and is labelled "after tax".
 */
export function isTaxAwareSolverEnabled(
  value: string | undefined = process.env.NEXT_PUBLIC_FF_TAX_AWARE_SOLVER,
): boolean {
  return resolveDefaultOnFlag(value, null);
}
