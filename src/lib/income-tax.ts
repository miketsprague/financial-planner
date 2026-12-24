import { getUkTaxTables, UK_TAX_2026_27, type UkNiValues } from "./tax-config";

export type UkTaxTables = typeof UK_TAX_2026_27;

export type UkIncomeInput = {
  /** Employment, pension, self-employment, rental income etc. */
  nonSavings: number;
  savings?: number;
  dividends?: number;
};

export type EmployeeNiConfig = UkNiValues & { weeksPerYear?: number };

export type UkIncomeTaxResult = {
  personalAllowance: number;
  taxableNonSavings: number;
  taxableSavings: number;
  taxableDividends: number;
  incomeTax: number;
  savingsTax: number;
  dividendTax: number;
  employeeNi: number;
  totalTax: number;
  marginalRate: number;
};

type Band = { upTo: number; rate: number };

const clamp = (n: number): number => Math.max(0, n);

/** Tax on `amount` of income stacked from `start`, using band ceilings (taxable-income terms). */
function taxStacked(
  start: number,
  amount: number,
  bands: readonly Band[],
): number {
  let tax = 0;
  let lower = 0;
  for (const { upTo, rate } of bands) {
    const overlap = clamp(
      Math.min(start + amount, upTo) - Math.max(start, lower),
    );
    tax += overlap * rate;
    lower = upTo;
  }
  return tax;
}

export function personalAllowanceFor(
  totalIncome: number,
  tables: UkTaxTables,
): number {
  const { personalAllowance, taperThreshold } = tables.incomeTax.values;
  return clamp(
    personalAllowance - Math.floor(clamp(totalIncome - taperThreshold) / 2),
  );
}

export function employeeNi(
  annualEarnings: number,
  ni: EmployeeNiConfig,
): number {
  const weeks = ni.weeksPerYear ?? 52;
  const lower = ni.weeklyPrimaryThreshold * weeks;
  const upper = ni.weeklyUpperEarningsLimit * weeks;
  const main = clamp(Math.min(annualEarnings, upper) - lower) * ni.mainRate;
  return main + clamp(annualEarnings - upper) * ni.upperRate;
}

function computeTax(
  input: UkIncomeInput,
  tables: UkTaxTables,
): Omit<UkIncomeTaxResult, "employeeNi" | "totalTax" | "marginalRate"> {
  const {
    basicRateBand,
    basicRate,
    higherRate,
    additionalRate,
    additionalRateThreshold,
  } = tables.incomeTax.values;
  const savingsIncome = input.savings ?? 0;
  const dividendIncome = input.dividends ?? 0;
  const total = input.nonSavings + savingsIncome + dividendIncome;
  const pa = personalAllowanceFor(total, tables);

  // Allowance is used against non-savings first, then savings, then dividends.
  const taxableNonSavings = clamp(input.nonSavings - pa);
  const paLeft = clamp(pa - input.nonSavings);
  const taxableSavings = clamp(savingsIncome - paLeft);
  const paLeft2 = clamp(paLeft - savingsIncome);
  const taxableDividends = clamp(dividendIncome - paLeft2);

  const bands: Band[] = [
    { upTo: basicRateBand, rate: basicRate },
    { upTo: additionalRateThreshold, rate: higherRate },
    { upTo: Infinity, rate: additionalRate },
  ];
  const dividendBands: Band[] = [
    { upTo: basicRateBand, rate: tables.dividends.values.basicRate },
    { upTo: additionalRateThreshold, rate: tables.dividends.values.higherRate },
    { upTo: Infinity, rate: tables.dividends.values.additionalRate },
  ];

  const incomeTax = taxStacked(0, taxableNonSavings, bands);

  const sav = tables.savings.values;
  const totalTaxable = taxableNonSavings + taxableSavings + taxableDividends;
  const psa =
    totalTaxable > additionalRateThreshold
      ? sav.personalSavingsAllowance.additional
      : totalTaxable > basicRateBand
        ? sav.personalSavingsAllowance.higher
        : sav.personalSavingsAllowance.basic;
  const startingBand = Math.min(
    sav.startingRateBandMax,
    clamp(sav.startingRateBandMax - taxableNonSavings),
  );
  const nilSavings = Math.min(taxableSavings, startingBand + psa);
  const savingsTax = taxStacked(
    taxableNonSavings + nilSavings,
    taxableSavings - nilSavings,
    bands,
  );

  const nilDividends = Math.min(
    taxableDividends,
    tables.dividends.values.allowance,
  );
  const dividendTax = taxStacked(
    taxableNonSavings + taxableSavings + nilDividends,
    taxableDividends - nilDividends,
    dividendBands,
  );

  return {
    personalAllowance: pa,
    taxableNonSavings,
    taxableSavings,
    taxableDividends,
    incomeTax,
    savingsTax,
    dividendTax,
  };
}

/**
 * Calculates UK income tax for one tax year from the config tables.
 * Employee NI is charged on `nonSavings` (treated as earnings) using the config table unless `ni` overrides it.
 * marginalRate is the effect on total tax of an extra £1 of (measured over £2, as the taper steps per £2) non-savings income.
 */
export function calculateUkIncomeTax(
  input: UkIncomeInput,
  options: { taxYear?: string; ni?: EmployeeNiConfig } = {},
): UkIncomeTaxResult {
  const tables = getUkTaxTables(options.taxYear ?? "2026/27");
  if (!tables) throw new Error(`No UK tax tables for ${options.taxYear}`);
  const base = computeTax(input, tables);
  const ni = employeeNi(
    input.nonSavings,
    options.ni ?? tables.employeeNi.values,
  );
  const sumTax = (r: typeof base) => r.incomeTax + r.savingsTax + r.dividendTax;
  const bumped = computeTax(
    { ...input, nonSavings: input.nonSavings + 2 },
    tables,
  );
  return {
    ...base,
    employeeNi: ni,
    totalTax: sumTax(base) + ni,
    marginalRate: Math.round((sumTax(bumped) - sumTax(base)) * 5e5) / 1e6,
  };
}
