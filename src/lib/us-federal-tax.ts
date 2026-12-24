// Pure US federal income tax calculator driven entirely by src/lib/tax-config.ts tables.
import { US_TAX_2026, type UsBracket } from "./tax-config";

export type UsTaxFilingStatus = "single" | "mfj" | "mfs";

export type UsFederalTaxInput = {
  filingStatus: UsTaxFilingStatus;
  /** Ordinary income before the standard deduction (wages, interest, non-qualified dividends...). */
  ordinaryIncome: number;
  /** Qualified dividends, taxed at LTCG rates. */
  qualifiedDividends?: number;
  /** Net long-term capital gains, taxed at LTCG rates. */
  longTermGains?: number;
  /** Net investment income for NIIT. Defaults to qualified dividends + long-term gains. */
  netInvestmentIncome?: number;
  /** Income excluded under FEIE; added back to MAGI for NIIT. */
  feieExcluded?: number;
};

export type UsFederalTaxResult = {
  filingStatus: UsTaxFilingStatus;
  standardDeduction: number;
  taxableOrdinary: number;
  taxablePreferential: number;
  ordinaryTax: number;
  preferentialTax: number;
  niit: number;
  totalTax: number;
  /** True when the result depends on config figures flagged unverified (MFS brackets). */
  usesUnverifiedFigures: boolean;
};

export type UsFederalTaxComparison = {
  mfj: UsFederalTaxResult;
  mfs: UsFederalTaxResult;
  lower: UsFederalTaxResult;
};

const tables = US_TAX_2026;

function bracketsFor(status: UsTaxFilingStatus): readonly UsBracket[] {
  if (status === "mfs") return tables.ordinaryBracketsMfsAssumed.values;
  return tables.ordinaryBrackets.values[status];
}

function ordinaryTaxOn(
  taxable: number,
  brackets: readonly UsBracket[],
): number {
  let tax = 0;
  for (let i = 0; i < brackets.length; i++) {
    const { rate, over } = brackets[i];
    const upper = i + 1 < brackets.length ? brackets[i + 1].over : Infinity;
    if (taxable > over) tax += (Math.min(taxable, upper) - over) * rate;
  }
  return tax;
}

function preferentialTaxOn(
  base: number,
  amount: number,
  zeroTo: number,
  fifteenTo: number,
  rates: readonly [number, number, number],
): number {
  const top = base + amount;
  const zero = Math.max(0, Math.min(top, zeroTo) - base);
  const fifteen = Math.max(
    0,
    Math.min(top, fifteenTo) - Math.max(base, zeroTo),
  );
  const twenty = Math.max(0, top - Math.max(base, fifteenTo));
  return zero * rates[0] + fifteen * rates[1] + twenty * rates[2];
}

const nonNegative = (n: number | undefined): number => Math.max(0, n ?? 0);
const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;

/** Computes 2026 US federal tax (ordinary brackets, LTCG stacking, NIIT) for one filing status. */
export function calculateUsFederalTax(
  input: UsFederalTaxInput,
): UsFederalTaxResult {
  const { filingStatus } = input;
  const ordinary = nonNegative(input.ordinaryIncome);
  const qualifiedDividends = nonNegative(input.qualifiedDividends);
  const gains = nonNegative(input.longTermGains);
  const preferential = qualifiedDividends + gains;
  const standardDeduction = tables.standardDeduction.values[filingStatus];

  // The deduction absorbs ordinary income first; any excess reduces preferential income.
  const taxableOrdinary = Math.max(0, ordinary - standardDeduction);
  const taxablePreferential =
    Math.max(0, ordinary + preferential - standardDeduction) - taxableOrdinary;

  const ordinaryTax = ordinaryTaxOn(taxableOrdinary, bracketsFor(filingStatus));
  const ltcg = tables.longTermCapitalGains.values;
  const preferentialTax = preferentialTaxOn(
    taxableOrdinary,
    taxablePreferential,
    ltcg.zeroRateUpTo[filingStatus],
    ltcg.fifteenRateUpTo[filingStatus],
    ltcg.rates,
  );

  const niitValues = tables.niit.values;
  const magi = ordinary + preferential + nonNegative(input.feieExcluded);
  const nii = nonNegative(input.netInvestmentIncome ?? preferential);
  const niit =
    niitValues.rate *
    Math.min(nii, Math.max(0, magi - niitValues.magiThreshold[filingStatus]));

  return {
    filingStatus,
    standardDeduction,
    taxableOrdinary,
    taxablePreferential,
    ordinaryTax: round2(ordinaryTax),
    preferentialTax: round2(preferentialTax),
    niit: round2(niit),
    totalTax: round2(ordinaryTax + preferentialTax + niit),
    usesUnverifiedFigures: filingStatus === "mfs",
  };
}

export type UsSpouseIncome = Omit<UsFederalTaxInput, "filingStatus">;

const sumResults = (
  a: UsFederalTaxResult,
  b: UsFederalTaxResult,
): UsFederalTaxResult => ({
  filingStatus: "mfs",
  standardDeduction: a.standardDeduction + b.standardDeduction,
  taxableOrdinary: a.taxableOrdinary + b.taxableOrdinary,
  taxablePreferential: a.taxablePreferential + b.taxablePreferential,
  ordinaryTax: round2(a.ordinaryTax + b.ordinaryTax),
  preferentialTax: round2(a.preferentialTax + b.preferentialTax),
  niit: round2(a.niit + b.niit),
  totalTax: round2(a.totalTax + b.totalTax),
  usesUnverifiedFigures: true,
});

const addOpt = (a?: number, b?: number): number =>
  nonNegative(a) + nonNegative(b);

/**
 * Computes household tax under MFJ (incomes combined) and MFS (each spouse taxed separately,
 * totals summed) and returns the lower. Ties go to MFJ.
 */
export function compareMarriedFilingStatuses(
  spouseA: UsSpouseIncome,
  spouseB: UsSpouseIncome,
): UsFederalTaxComparison {
  const mfj = calculateUsFederalTax({
    filingStatus: "mfj",
    ordinaryIncome: addOpt(spouseA.ordinaryIncome, spouseB.ordinaryIncome),
    qualifiedDividends: addOpt(
      spouseA.qualifiedDividends,
      spouseB.qualifiedDividends,
    ),
    longTermGains: addOpt(spouseA.longTermGains, spouseB.longTermGains),
    netInvestmentIncome:
      spouseA.netInvestmentIncome === undefined &&
      spouseB.netInvestmentIncome === undefined
        ? undefined
        : addOpt(
            spouseA.netInvestmentIncome ??
              nonNegative(spouseA.qualifiedDividends) +
                nonNegative(spouseA.longTermGains),
            spouseB.netInvestmentIncome ??
              nonNegative(spouseB.qualifiedDividends) +
                nonNegative(spouseB.longTermGains),
          ),
    feieExcluded: addOpt(spouseA.feieExcluded, spouseB.feieExcluded),
  });
  const mfs = sumResults(
    calculateUsFederalTax({ ...spouseA, filingStatus: "mfs" }),
    calculateUsFederalTax({ ...spouseB, filingStatus: "mfs" }),
  );
  return { mfj, mfs, lower: mfs.totalTax < mfj.totalTax ? mfs : mfj };
}
