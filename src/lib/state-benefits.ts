// Pure estimators for UK State Pension and US Social Security income.
// Unverified items are assumptions surfaced via `assumptions`/`flags`, never silently modelled.
import { calculateUkIncomeTax } from "./income-tax";
import {
  TRIPLE_LOCK_FLOOR,
  UK_STATE_PENSION_2026_27,
  getUkTaxTables,
} from "./tax-config";
import {
  calculateUsFederalTax,
  type UsTaxFilingStatus,
} from "./us-federal-tax";

const SP = UK_STATE_PENSION_2026_27.newStatePension.values;
const C3 = UK_STATE_PENSION_2026_27.voluntaryClass3.values;
const nonNeg = (n: number | undefined): number =>
  Number.isFinite(n) ? Math.max(0, n as number) : 0;

export type StatePensionEstimate = {
  qualifyingYears: number;
  /** Fraction of the full new State Pension, 0 below the minimum qualifying years. */
  proportion: number;
  weekly: number;
  annual: number;
};

/** New State Pension (2026/27 rates): 0 below 10 qualifying years, pro rata to 35, capped at the full amount. */
export function computeStatePensionAnnual(
  qualifyingYears: number,
): StatePensionEstimate {
  const years = Math.min(Math.floor(nonNeg(qualifyingYears)), 99);
  const proportion =
    years < SP.minimumQualifyingYears
      ? 0
      : Math.min(years, SP.qualifyingYearsForFull) / SP.qualifyingYearsForFull;
  const weekly = SP.fullNewWeekly * proportion;
  return {
    qualifyingYears: years,
    proportion,
    weekly,
    annual: weekly * SP.weeksPerYear,
  };
}

/** Triple lock: highest of CPI, average earnings growth and 2.5%. */
export function tripleLockRate(cpi: number, earningsGrowth: number): number {
  return Math.max(cpi, earningsGrowth, TRIPLE_LOCK_FLOOR);
}

/** Annual State Pension after `years` of uprating at `rate`, optionally increased by a user-supplied deferral uplift. */
export function upratedStatePension(
  annual: number,
  years: number,
  rate: number,
  deferralUplift = 0,
): number {
  return (
    nonNeg(annual) *
    (1 + nonNeg(deferralUplift)) *
    Math.pow(1 + rate, nonNeg(years))
  );
}

/** Annual cost of buying `years` of voluntary Class 3 NI (secondary-sourced rate). */
export function class3AnnualCost(): number {
  return C3.weekly * C3.weeksPerYear;
}

export type SocialSecurityEstimate = {
  claimAge: number;
  annual: number;
};

export const SS_MIN_CLAIM_AGE = 62;
export const SS_MAX_CLAIM_AGE = 70;

/**
 * Social Security is a user input: the monthly benefit at the chosen claiming age (from the user's SSA statement).
 * PIA bend points, claiming adjustments and totalisation are unverified so are not modelled.
 */
export function estimateSocialSecurity(
  monthlyBenefitAtClaimAge: number,
  claimAge: number,
): SocialSecurityEstimate {
  if (
    !Number.isInteger(claimAge) ||
    claimAge < SS_MIN_CLAIM_AGE ||
    claimAge > SS_MAX_CLAIM_AGE
  ) {
    throw new RangeError(
      `Claim age must be a whole number from ${SS_MIN_CLAIM_AGE} to ${SS_MAX_CLAIM_AGE}`,
    );
  }
  return { claimAge, annual: nonNeg(monthlyBenefitAtClaimAge) * 12 };
}

export const STATE_BENEFIT_ASSUMPTIONS = [
  "Social Security claiming-age adjustments, PIA and UK-US totalisation are unverified: enter the benefit from your SSA statement.",
  "UK-resident: Social Security is taxable only in the UK (US-UK treaty Art. 17(3)); no WEP/GPO offset applies.",
  "Whether the US also taxes the UK State Pension for a US citizen is an open question: modelled conservatively as US-taxable with a UK foreign tax credit. Confirm with an adviser.",
  "Deferral uplift is not encoded; supply it yourself if modelling deferral.",
] as const;

export type StateBenefitTaxInput = {
  ukStatePension: number;
  socialSecurity: number;
  /** Other income taxed as UK non-savings income (and US ordinary income). */
  otherIncome?: number;
  usFilingStatus?: UsTaxFilingStatus;
  ukTaxYear?: string;
};

export type StateBenefitTaxResult = {
  ukTax: number;
  usTaxBeforeCredit: number;
  /** UK tax on the State Pension, creditable up to the US tax attributable to it. */
  foreignTaxCredit: number;
  usTaxAfterCredit: number;
  totalTax: number;
  assumptions: readonly string[];
};

/** Tax on State Pension + Social Security for a UK resident US person, from the year-keyed tax engines. */
export function taxStateBenefits(
  input: StateBenefitTaxInput,
): StateBenefitTaxResult {
  const year = input.ukTaxYear ?? "2026/27";
  const tables = getUkTaxTables(year);
  if (!tables) throw new Error(`No UK tax tables for ${year}`);
  const noNi = { ...tables.employeeNi.values, mainRate: 0, upperRate: 0 };
  const sp = nonNeg(input.ukStatePension);
  const ss = nonNeg(input.socialSecurity);
  const other = nonNeg(input.otherIncome);
  const status = input.usFilingStatus ?? "single";

  const uk = (nonSavings: number) =>
    calculateUkIncomeTax({ nonSavings }, { taxYear: year, ni: noNi }).totalTax;
  const us = (ordinaryIncome: number) =>
    calculateUsFederalTax({ filingStatus: status, ordinaryIncome }).totalTax;

  const ukTax = uk(other + sp + ss);
  const ukOnPension = ukTax - uk(other + ss);
  // Social Security is UK-only under Art. 17(3), so it is excluded from US income.
  const usBefore = us(other + sp);
  const usOnPension = usBefore - us(other);
  const credit = Math.max(0, Math.min(ukOnPension, usOnPension));
  const usAfter = usBefore - credit;
  return {
    ukTax,
    usTaxBeforeCredit: usBefore,
    foreignTaxCredit: credit,
    usTaxAfterCredit: usAfter,
    totalTax: ukTax + usAfter,
    assumptions: STATE_BENEFIT_ASSUMPTIONS,
  };
}
