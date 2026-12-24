// Pure gross-to-net withdrawal tax by account wrapper for a UK-resident or US-resident person,
// optionally a US person (citizen/green-card holder) who is taxed by the US on worldwide income.
// Built on the UK income tax engine and the US federal engine; figures come from tax-config.ts.
import { calculateUkIncomeTax } from "./income-tax";
import {
  calculateUsFederalTax,
  type UsTaxFilingStatus,
} from "./us-federal-tax";
import { UK_TAX_2026_27, US_TAX_2026 } from "./tax-config";

export type Wrapper = "isa" | "sipp" | "401k" | "ira" | "roth" | "gia";

export type WrapperWarning =
  | "isa-us-taxable-annually"
  | "isa-pfic"
  | "sipp-lump-sum-us-exemption-inferred"
  | "roth-not-qualified-taxed-as-ordinary"
  | "rmd-required"
  | "below-uk-pension-access-age"
  | "uk-access-age-unverified";

export type WithdrawalInput = {
  wrapper: Wrapper;
  /** Gross amount withdrawn, in GBP. */
  gross: number;
  age: number;
  residence: "uk" | "us";
  /** US citizen / green-card holder: taxed by the US on worldwide income even when UK-resident. */
  usPerson: boolean;
  /** USD per GBP, used to run the US engine on GBP amounts. */
  usdPerGbp: number;
  usFilingStatus?: UsTaxFilingStatus;
  /** Other taxable non-savings income this year (GBP), stacked beneath this withdrawal. */
  otherOrdinaryIncome?: number;
  /** GIA only: share of the withdrawal that is capital gain (0-1). Defaults to 0. */
  gainFraction?: number;
  /** SIPP only: UK Lump Sum Allowance already used (GBP). */
  lumpSumAllowanceUsed?: number;
  /** Roth only: whether the distribution is qualified. Defaults to true. */
  rothQualified?: boolean;
  /** Date of the withdrawal, used for the UK access age. ISO date (YYYY-MM-DD). */
  onDate?: string;
};

export type WithdrawalResult = {
  wrapper: Wrapper;
  gross: number;
  ukTax: number;
  /** US tax after crediting UK tax paid on the same income (residual only). */
  usResidualTax: number;
  totalTax: number;
  net: number;
  /** Of `gross`, the part that is a UK tax-free pension lump sum. */
  taxFreeLumpSum: number;
  warnings: readonly WrapperWarning[];
};

const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;
const nn = (n: number | undefined): number => Math.max(0, n ?? 0);

const NO_NI = {
  ...UK_TAX_2026_27.employeeNi.values,
  mainRate: 0,
  upperRate: 0,
};

function ukIncomeTaxOn(extra: number, other: number): number {
  const total = (n: number) =>
    calculateUkIncomeTax({ nonSavings: n }, { ni: NO_NI }).totalTax;
  return total(other + extra) - total(other);
}

function usOrdinaryTaxOn(
  extraUsd: number,
  otherUsd: number,
  status: UsTaxFilingStatus,
): number {
  const total = (n: number) =>
    calculateUsFederalTax({ filingStatus: status, ordinaryIncome: n }).totalTax;
  return total(otherUsd + extraUsd) - total(otherUsd);
}

function ukCgtOn(gain: number, otherOrdinary: number): number {
  const { annualExemptAmount, basicRate, higherRate } =
    UK_TAX_2026_27.capitalGainsTax.values;
  const { personalAllowance, basicRateBand } = UK_TAX_2026_27.incomeTax.values;
  const taxable = Math.max(0, gain - annualExemptAmount);
  const headroom = Math.max(
    0,
    basicRateBand - Math.max(0, otherOrdinary - personalAllowance),
  );
  const atBasic = Math.min(taxable, headroom);
  return atBasic * basicRate + (taxable - atBasic) * higherRate;
}

function usLtcgOn(
  gainUsd: number,
  otherUsd: number,
  status: UsTaxFilingStatus,
): number {
  const total = (g: number) =>
    calculateUsFederalTax({
      filingStatus: status,
      ordinaryIncome: otherUsd,
      longTermGains: g,
    }).totalTax;
  return total(gainUsd) - total(0);
}

/** UK minimum pension access age on a date; the 2028 rise is UNVERIFIED in config. */
export function ukMinimumAccessAge(onDate: string): number {
  const { minimumAccessAge, minimumAccessAgeFrom2028 } =
    UK_TAX_2026_27.pensionAccess.values;
  return onDate >= "2028-04-06" ? minimumAccessAgeFrom2028 : minimumAccessAge;
}

/** True once US RMDs apply to 401k/IRA balances (age 73 per config; 75 from 2033 is unverified, not modelled). */
export function isRmdRequired(age: number): boolean {
  return age >= US_TAX_2026.rmd.values.startAge;
}

/**
 * Gross-to-net for one withdrawal. Simplifications: tax on the withdrawal is the increment over
 * `otherOrdinaryIncome`; where both countries tax the same income, UK tax is credited against US
 * tax so only the residual US tax is added; US-resident people owe no UK tax.
 */
export function calculateWithdrawal(input: WithdrawalInput): WithdrawalResult {
  const gross = nn(input.gross);
  const other = nn(input.otherOrdinaryIncome);
  const status = input.usFilingStatus ?? "single";
  const fx = input.usdPerGbp;
  const ukResident = input.residence === "uk";
  const usTaxes = input.usPerson || input.residence === "us";
  const warnings: WrapperWarning[] = [];

  let ukTax = 0;
  let usTax = 0;
  let taxFreeLumpSum = 0;
  let ukCreditable = 0;

  const ordinary = (amount: number) => {
    if (ukResident) ukTax += ukIncomeTaxOn(amount, other);
    if (usTaxes) usTax += usOrdinaryTaxOn(amount * fx, other * fx, status);
    ukCreditable = ukTax;
  };

  switch (input.wrapper) {
    case "isa":
      // Withdrawal is of already-taxed money; the US taxes growth yearly (see isaAnnualUsTax).
      if (input.usPerson) warnings.push("isa-us-taxable-annually", "isa-pfic");
      break;
    case "gia": {
      const gain = gross * Math.min(1, nn(input.gainFraction));
      if (ukResident) ukTax += ukCgtOn(gain, other);
      if (usTaxes) usTax += usLtcgOn(gain * fx, other * fx, status);
      ukCreditable = ukTax;
      break;
    }
    case "sipp": {
      const { taxFreeLumpSumRate, lumpSumAllowance } =
        UK_TAX_2026_27.pension.values;
      const lsaLeft = Math.max(
        0,
        lumpSumAllowance - nn(input.lumpSumAllowanceUsed),
      );
      taxFreeLumpSum = Math.min(gross * taxFreeLumpSumRate, lsaLeft);
      // Treaty Art 17(1)(b) likely exempts the lump sum in the US: an inference, so flagged.
      if (input.usPerson || input.residence === "us")
        warnings.push("sipp-lump-sum-us-exemption-inferred");
      ordinary(gross - taxFreeLumpSum);
      const onDate = input.onDate ?? "2026-12-24";
      if (input.age < ukMinimumAccessAge(onDate))
        warnings.push("below-uk-pension-access-age");
      warnings.push("uk-access-age-unverified");
      break;
    }
    case "401k":
    case "ira":
      ordinary(gross);
      if (isRmdRequired(input.age)) warnings.push("rmd-required");
      break;
    case "roth":
      if (input.rothQualified === false) {
        ordinary(gross);
        warnings.push("roth-not-qualified-taxed-as-ordinary");
      }
      break;
  }

  const usResidual = Math.max(0, usTax / fx - ukCreditable);
  const totalTax = ukTax + usResidual;
  return {
    wrapper: input.wrapper,
    gross,
    ukTax: round2(ukTax),
    usResidualTax: round2(usResidual),
    totalTax: round2(totalTax),
    net: round2(gross - totalTax),
    taxFreeLumpSum: round2(taxFreeLumpSum),
    warnings,
  };
}

/**
 * Extra US federal tax in a year on ISA interest/dividends/gains for a US person (the ISA is not a
 * US-recognised wrapper). Assumes ordinary-rate interest and LTCG-rate gains; PFIC (Form 8621)
 * treatment of UK funds can be harsher and is NOT modelled.
 */
export function isaAnnualUsTax(args: {
  interestGbp: number;
  gainsGbp: number;
  otherOrdinaryIncomeGbp: number;
  usdPerGbp: number;
  usFilingStatus?: UsTaxFilingStatus;
}): number {
  const status = args.usFilingStatus ?? "single";
  const fx = args.usdPerGbp;
  const base = calculateUsFederalTax({
    filingStatus: status,
    ordinaryIncome: nn(args.otherOrdinaryIncomeGbp) * fx,
  }).totalTax;
  const withIsa = calculateUsFederalTax({
    filingStatus: status,
    ordinaryIncome:
      (nn(args.otherOrdinaryIncomeGbp) + nn(args.interestGbp)) * fx,
    longTermGains: nn(args.gainsGbp) * fx,
  }).totalTax;
  return round2((withIsa - base) / fx);
}
