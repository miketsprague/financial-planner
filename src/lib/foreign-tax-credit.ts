// Pure foreign tax credit (FTC) calculator: UK tax credited against US federal liability.
// Builds on calculateUsFederalTax; figures come from src/lib/tax-config.ts.
import { US_TAX_2026 } from "./tax-config";
import {
  calculateUsFederalTax,
  type UsFederalTaxInput,
  type UsFederalTaxResult,
} from "./us-federal-tax";

export type FtcBasket = "general" | "passive";

export type FtcCarryforward = {
  /** Tax year in which the excess arose. */
  taxYear: number;
  amount: number;
};

export type FtcBasketInput = {
  /** Foreign-source ordinary income in this basket (already included in ordinaryIncome). */
  foreignOrdinaryIncome?: number;
  /** Foreign-source qualified dividends in this basket (included in qualifiedDividends). */
  foreignQualifiedDividends?: number;
  /** Foreign-source long-term gains in this basket (included in longTermGains). */
  foreignLongTermGains?: number;
  /** Foreign (UK) tax paid or accrued on this basket's income, in USD. */
  foreignTaxPaid?: number;
  carryforwards?: readonly FtcCarryforward[];
};

export type ForeignTaxCreditInput = {
  taxYear: number;
  us: UsFederalTaxInput;
  baskets: Partial<Record<FtcBasket, FtcBasketInput>>;
  /** Rate band of preferential income; sets the 15%/37% or 20%/37% scaling. Default 0.15. */
  preferentialRate?: 0.15 | 0.2;
};

export type FtcBasketResult = {
  limitation: number;
  foreignTaxAvailable: number;
  credit: number;
  excessCarryforward: readonly FtcCarryforward[];
  expiredCarryforward: number;
};

export type ForeignTaxCreditResult = {
  usTax: UsFederalTaxResult;
  baskets: Record<FtcBasket, FtcBasketResult>;
  totalCredit: number;
  /** US income tax after credit, excluding NIIT. */
  incomeTaxAfterCredit: number;
  /** NIIT is not creditable under the FTC and remains payable. */
  niit: number;
  /** All US tax still payable after credits. */
  residualUsTax: number;
  usesUnverifiedFigures: boolean;
};

/** Simplifying assumptions to display alongside any FTC result. */
export const FTC_ASSUMPTIONS: readonly string[] = [
  "FTC is used rather than FEIE: FEIE covers earned income only and forfeits credits.",
  "General and passive baskets are limited separately; no cross-basket credit.",
  "Qualified dividends and gains are scaled by 15%/37% (0.4054) or 20%/37% (0.5405) in the limitation.",
  "Carryover is 1 year back / 10 forward per basket (IRC §904(c), unverified); carryback is not modelled.",
  "The US-UK treaty saving clause keeps worldwide US taxation; Art 17(1)(b) and 18(1) pensions are exempt from it, Art 17(2) lump sums stay US-taxable (not modelled beyond the caller's income inputs).",
  "NIIT is not credited and is shown as residual US tax.",
  "MFS limitation is per spouse; MFJ is combined. Call once per return.",
  "Foreign tax is supplied in USD by the caller; currency conversion is not performed here.",
];

const cfg = US_TAX_2026.foreignTaxCredit.values;
const nn = (n: number | undefined): number => Math.max(0, n ?? 0);
const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;
const BASKETS: readonly FtcBasket[] = ["general", "passive"];

function computeBasket(
  b: FtcBasketInput,
  usIncomeTax: number,
  taxableIncome: number,
  differential: number,
  taxYear: number,
): FtcBasketResult {
  const adjustedIncome =
    nn(b.foreignOrdinaryIncome) +
    (nn(b.foreignQualifiedDividends) + nn(b.foreignLongTermGains)) *
      differential;
  const fraction =
    taxableIncome > 0 ? Math.min(1, adjustedIncome / taxableIncome) : 0;
  const limitation = usIncomeTax * fraction;

  const live: FtcCarryforward[] = [];
  let expired = 0;
  for (const c of [...(b.carryforwards ?? [])].sort(
    (a, z) => a.taxYear - z.taxYear,
  )) {
    if (taxYear - c.taxYear > cfg.carryforwardYears) expired += nn(c.amount);
    else if (nn(c.amount) > 0) live.push({ ...c, amount: nn(c.amount) });
  }

  // Current-year tax is used first, then the oldest carryforwards.
  let room = limitation;
  const current = nn(b.foreignTaxPaid);
  const usedCurrent = Math.min(current, room);
  room -= usedCurrent;
  let credit = usedCurrent;
  const remaining: FtcCarryforward[] = [];
  for (const c of live) {
    const used = Math.min(c.amount, room);
    room -= used;
    credit += used;
    if (c.amount - used > 0)
      remaining.push({ taxYear: c.taxYear, amount: round2(c.amount - used) });
  }
  const excessCurrent = current - usedCurrent;
  if (excessCurrent > 0)
    remaining.push({ taxYear: taxYear, amount: round2(excessCurrent) });

  return {
    limitation: round2(limitation),
    foreignTaxAvailable: round2(
      current + live.reduce((s, c) => s + c.amount, 0),
    ),
    credit: round2(credit),
    excessCarryforward: remaining,
    expiredCarryforward: round2(expired),
  };
}

/** Computes the US foreign tax credit by basket and the residual US tax after it. */
export function calculateForeignTaxCredit(
  input: ForeignTaxCreditInput,
): ForeignTaxCreditResult {
  const usTax = calculateUsFederalTax(input.us);
  const usIncomeTax = usTax.ordinaryTax + usTax.preferentialTax;
  const taxable = usTax.taxableOrdinary + usTax.taxablePreferential;
  const differential = (input.preferentialRate ?? 0.15) / cfg.topOrdinaryRate;

  const baskets = {} as Record<FtcBasket, FtcBasketResult>;
  let totalCredit = 0;
  for (const name of BASKETS) {
    const result = computeBasket(
      input.baskets[name] ?? {},
      usIncomeTax,
      taxable,
      differential,
      input.taxYear,
    );
    baskets[name] = result;
    totalCredit += result.credit;
  }
  // Baskets share one liability; cap in case the per-basket limits overlap.
  totalCredit = Math.min(totalCredit, usIncomeTax);
  const incomeTaxAfterCredit = round2(usIncomeTax - totalCredit);
  return {
    usTax,
    baskets,
    totalCredit: round2(totalCredit),
    incomeTaxAfterCredit,
    niit: usTax.niit,
    residualUsTax: round2(incomeTaxAfterCredit + usTax.niit),
    usesUnverifiedFigures:
      usTax.usesUnverifiedFigures ||
      US_TAX_2026.foreignTaxCredit.verifiedStatus === "unverified",
  };
}
