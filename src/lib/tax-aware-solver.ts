// Pure tax-aware "Your number": the pot needed so that retirement spending is met AFTER tax.
// Composes the existing engines (wrapper-tax, income-tax, us-federal-tax, foreign-tax-credit)
// and the household model. All figures come from the year-keyed tax-config.ts tables.
import type { Account, AccountType, Benefit, Plan } from "@/types";
import { benefitIncomeAtAge, inflationFactor } from "./calculations";
import { convertToReportingCurrency, normalizeGbpPerUsd } from "./currency";
import { calculateForeignTaxCredit } from "./foreign-tax-credit";
import {
  allAccounts,
  householdRetirementAge,
  householdRetirementInputs,
  isPrimaryUsPerson,
} from "./household";
import { calculateUkIncomeTax } from "./income-tax";
import {
  solveRequiredPortfolio,
  type SolveOptions,
} from "./required-portfolio";
import {
  UK_STATE_PENSION_2026_27,
  UK_TAX_2026_27,
  US_TAX_2026,
  type VerifiedStatus,
} from "./tax-config";
import { calculateWithdrawal, type Wrapper } from "./wrapper-tax";

export const TAX_AWARE_UK_YEAR = "2026/27";
export const TAX_AWARE_US_YEAR = "2026";

/** Share of a taxable-brokerage (GIA) withdrawal assumed to be capital gain. Illustrative, not a tax figure. */
export const DEFAULT_GIA_GAIN_FRACTION = 0.5;

export type AppliedFilingStatus = "none" | "mfj" | "mfs";

export type TaxAwareResult = {
  /** Pot needed at retirement (today's money, reporting currency) to fund spending after tax. */
  requiredPot: number;
  /** The same solve with no tax, for comparison. */
  preTaxRequiredPot: number;
  /** Gross-up applied to each year's net withdrawal need (>= 1). */
  grossUpFactor: number;
  successProbability: number;
  threshold: number;
  rule4Percent: number;
  rule3_5Percent: number;
  /** First retirement year, today's money, reporting currency. */
  firstYear: {
    netSpending: number;
    stateBenefitsGross: number;
    grossWithdrawal: number;
    ukTax: number;
    usResidualTax: number;
    totalTax: number;
  };
  filing: {
    requested: "auto" | "mfj" | "mfs" | "none";
    applied: AppliedFilingStatus;
    /** Household residual US tax under each status (reporting currency); null when not applicable. */
    mfjResidualUs: number | null;
    mfsResidualUs: number | null;
  };
  /** True when any table actually used is not `verified`, or MFS/FTC figures were applied. */
  usesUnverifiedFigures: boolean;
  weakestStatus: VerifiedStatus;
  /** Tax years of the tables used, e.g. "UK 2026/27 · US 2026". */
  taxYearLabel: string;
  /** Human-readable simplifications; show beside the number. */
  assumptions: readonly string[];
};

const RANK: Record<VerifiedStatus, number> = {
  verified: 0,
  secondary: 1,
  unverified: 2,
};

export const TAX_AWARE_ASSUMPTIONS: readonly string[] = [
  "Everyone is treated as UK tax-resident in retirement; US persons are also taxed by the US on worldwide income, with UK tax credited (foreign tax credit).",
  "Spending is what you want to receive after tax. The pot funds withdrawals plus the tax on them.",
  "Tax is computed on a representative first retirement year in today's money using 2026 tables, and the resulting gross-up is applied to every later year (thresholds are assumed to rise with inflation).",
  "Withdrawals are split across accounts in proportion to today's balances; joint accounts are split 50/50. Cash and other accounts are treated as untaxed.",
  "Without a household, the person is treated as not a US person: mark people as US persons in the household section to include US tax.",
  `Taxable brokerage withdrawals are assumed to be ${DEFAULT_GIA_GAIN_FRACTION * 100}% capital gain (illustrative).`,
  "UK ISA growth is not taxed annually by the US here, and PFIC treatment of UK funds is not modelled.",
  "Pension tax-free lump sum is 25% of each SIPP withdrawal up to the Lump Sum Allowance; the UK pension access age is unverified.",
  "State Pension is treated as US-taxable with a UK credit (conservative); Social Security is taxed in the UK only (treaty Art. 17(3)).",
];

function weakestOf(
  tables: readonly { verifiedStatus: VerifiedStatus }[],
): VerifiedStatus {
  return tables.reduce<VerifiedStatus>(
    (w, t) => (RANK[t.verifiedStatus] > RANK[w] ? t.verifiedStatus : w),
    "verified",
  );
}

/** Wrapper used to tax withdrawals from an account type; `untaxed` for cash/property/other. */
export function wrapperForAccountType(type: AccountType): Wrapper | "untaxed" {
  return WRAPPER_BY_TYPE[type];
}

type Bucket = { person: 0 | 1; wrapper: Wrapper | "untaxed"; weight: number };

type Person = {
  usPerson: boolean;
  age: number;
  statePension: number;
  socialSecurity: number;
  otherBenefits: number;
};

const WRAPPER_BY_TYPE: Record<AccountType, Wrapper | "untaxed"> = {
  cash: "untaxed",
  property: "untaxed",
  other: "untaxed",
  "uk-isa": "isa",
  "uk-sipp": "sipp",
  "uk-workplace-pension": "sipp",
  "uk-taxable": "gia",
  "us-401k": "401k",
  "us-traditional-ira": "ira",
  "us-roth-ira": "roth",
  "us-taxable-brokerage": "gia",
};

const nn = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

function ukIncomeTaxOnly(nonSavings: number): number {
  const noNi = {
    ...UK_TAX_2026_27.employeeNi.values,
    mainRate: 0,
    upperRate: 0,
  };
  return calculateUkIncomeTax({ nonSavings }, { ni: noNi }).totalTax;
}

type PersonTax = {
  ukTax: number;
  /** Ordinary income the US taxes (GBP). */
  usOrdinary: number;
  usGains: number;
  /** UK tax creditable against US tax on ordinary income / on gains (GBP). */
  creditOrdinary: number;
  creditGains: number;
  usedWrappers: Set<Wrapper>;
};

function taxPerson(
  person: Person,
  draws: Partial<Record<Wrapper, number>>,
  fx: number,
): PersonTax {
  const baseOther =
    person.statePension + person.socialSecurity + person.otherBenefits;
  let other = baseOther;
  let ukTax = ukIncomeTaxOnly(baseOther);
  let usOrdinary = person.statePension + person.otherBenefits;
  const used = new Set<Wrapper>();
  const call = (wrapper: Wrapper, gross: number, gainFraction?: number) =>
    calculateWithdrawal({
      wrapper,
      gross,
      age: person.age,
      residence: "uk",
      usPerson: false,
      usdPerGbp: fx,
      otherOrdinaryIncome: other,
      gainFraction,
    });

  for (const wrapper of ["sipp", "401k", "ira"] as const) {
    const gross = draws[wrapper] ?? 0;
    if (gross <= 0) continue;
    used.add(wrapper);
    const r = call(wrapper, gross);
    ukTax += r.ukTax;
    const taxable = gross - r.taxFreeLumpSum;
    other += taxable;
    usOrdinary += taxable;
  }
  const ordinaryUkTax = ukTax;
  const noSsUkTax = ukIncomeTaxOnly(Math.max(0, other - person.socialSecurity));
  let usGains = 0;
  let cgt = 0;
  const gia = draws.gia ?? 0;
  if (gia > 0) {
    used.add("gia");
    const r = call("gia", gia, DEFAULT_GIA_GAIN_FRACTION);
    cgt = r.ukTax;
    ukTax += cgt;
    usGains = gia * DEFAULT_GIA_GAIN_FRACTION;
  }
  // Social Security is UK-only, so the UK tax on it cannot be credited in the US.
  const creditOrdinary = Math.min(ordinaryUkTax, noSsUkTax);
  return {
    ukTax,
    usOrdinary,
    usGains,
    creditOrdinary,
    creditGains: cgt,
    usedWrappers: used,
  };
}

type UsOutcome = { residualGbp: number; unverified: boolean };

function usResidual(
  members: readonly PersonTax[],
  status: "mfj" | "mfs" | "single",
  fx: number,
): UsOutcome {
  const sum = (f: (p: PersonTax) => number) =>
    members.reduce((s, p) => s + f(p), 0);
  const ordinary = sum((p) => p.usOrdinary) * fx;
  const gains = sum((p) => p.usGains) * fx;
  const r = calculateForeignTaxCredit({
    taxYear: Number(TAX_AWARE_US_YEAR),
    us: {
      filingStatus: status,
      ordinaryIncome: ordinary,
      longTermGains: gains,
    },
    baskets: {
      general: {
        foreignOrdinaryIncome: ordinary,
        foreignTaxPaid: sum((p) => p.creditOrdinary) * fx,
      },
      passive: {
        foreignLongTermGains: gains,
        foreignTaxPaid: sum((p) => p.creditGains) * fx,
      },
    },
  });
  return {
    residualGbp: r.residualUsTax / fx,
    unverified: r.usesUnverifiedFigures,
  };
}

/**
 * Pot (today's money) needed to fund the plan's retirement spending after UK and US tax, or null
 * when the plan cannot be solved. Uses the household's filing election (`auto` picks the lower
 * residual US tax of married-filing-jointly and separately).
 */
export function solveTaxAwareRequiredPortfolio(
  plan: Plan,
  options: SolveOptions = {},
): TaxAwareResult | null {
  const { assumptions, profile } = plan;
  const gbpPerUsd = normalizeGbpPerUsd(assumptions.gbpPerUsd);
  const fx = 1 / gbpPerUsd;
  const toGbp = (amount: number, from: Account["currency"]) =>
    convertToReportingCurrency(amount, from, "GBP", gbpPerUsd);
  const reportingFromGbp = profile.reportingCurrency === "GBP" ? 1 : fx;

  const preTax = solveRequiredPortfolio(plan, options);
  if (!preTax) return null;

  const household = plan.household;
  const startAge = householdRetirementAge(plan);
  const yearsToRet = Math.max(0, startAge - profile.currentAge);
  const deflator = inflationFactor(assumptions.inflationRate, yearsToRet);

  let spendingToday: number;
  if (household) {
    const inputs = householdRetirementInputs(plan);
    if (!inputs) return null;
    spendingToday = toGbp(inputs.spendingToday, profile.reportingCurrency);
  } else {
    spendingToday = toGbp(
      plan.cashFlow.retirementSpending.amount,
      plan.cashFlow.retirementSpending.currency,
    );
  }
  spendingToday = nn(spendingToday);

  const personBenefits = (benefits: Benefit[], age: number) => {
    const at = (kind: Benefit["kind"] | "other") =>
      benefitIncomeAtAge(
        benefits.filter((b) =>
          kind === "other" ? b.kind === "other" : b.kind === kind,
        ),
        age,
        toGbp,
      ) / deflator;
    return {
      statePension: at("uk-state-pension"),
      socialSecurity: at("us-social-security"),
      otherBenefits: at("other"),
    };
  };

  const people: Person[] = [
    {
      usPerson: isPrimaryUsPerson(plan),
      age: startAge,
      ...personBenefits(plan.benefits, startAge),
    },
  ];
  if (household) {
    const partnerAge = household.partner.currentAge + yearsToRet;
    people.push({
      usPerson: household.partner.isUsPerson === true,
      age: partnerAge,
      ...personBenefits(household.partner.benefits, partnerAge),
    });
  }

  const buckets: Bucket[] = [];
  const addAccount = (a: Account, person: 0 | 1, share: number) => {
    const weight = toGbp(nn(a.balance), a.currency) * share;
    if (weight > 0)
      buckets.push({ person, wrapper: WRAPPER_BY_TYPE[a.type], weight });
  };
  if (household) {
    plan.accounts.forEach((a) => addAccount(a, 0, 1));
    household.partner.accounts.forEach((a) => addAccount(a, 1, 1));
    household.jointAccounts.forEach((a) => {
      addAccount(a, 0, 0.5);
      addAccount(a, 1, 0.5);
    });
  } else {
    allAccounts(plan).forEach((a) => addAccount(a, 0, 1));
  }
  const totalWeight = buckets.reduce((s, b) => s + b.weight, 0);

  const benefitsGross = people.reduce(
    (s, p) => s + p.statePension + p.socialSecurity + p.otherBenefits,
    0,
  );
  const usMembers = people.filter((p) => p.usPerson);
  const requested = household
    ? usMembers.length > 0
      ? (household.filingElection ?? "auto")
      : "none"
    : "none";

  type Evaluation = {
    ukTax: number;
    usResidual: number;
    applied: AppliedFilingStatus;
    mfj: number | null;
    mfs: number | null;
    unverified: boolean;
    wrappers: Set<Wrapper>;
  };

  const evaluate = (withdrawal: number): Evaluation => {
    const draws: Partial<Record<Wrapper, number>>[] = people.map(() => ({}));
    for (const b of buckets) {
      if (b.wrapper === "untaxed") continue;
      const share = totalWeight > 0 ? (withdrawal * b.weight) / totalWeight : 0;
      draws[b.person][b.wrapper] = (draws[b.person][b.wrapper] ?? 0) + share;
    }
    // With no recorded balances, treat the whole withdrawal as ordinary pension income.
    if (totalWeight === 0) draws[0].sipp = withdrawal;

    const taxes = people.map((p, i) => taxPerson(p, draws[i], fx));
    const ukTax = taxes.reduce((s, t) => s + t.ukTax, 0);
    const wrappers = new Set<Wrapper>();
    taxes.forEach((t) => t.usedWrappers.forEach((w) => wrappers.add(w)));

    if (usMembers.length === 0)
      return {
        ukTax,
        usResidual: 0,
        applied: "none",
        mfj: null,
        mfs: null,
        unverified: false,
        wrappers,
      };

    const usTaxes = taxes.filter((_, i) => people[i].usPerson);
    const mfj = usResidual(taxes, "mfj", fx);
    const mfsParts = usTaxes.map((t) => usResidual([t], "mfs", fx));
    const mfs = {
      residualGbp: mfsParts.reduce((s, p) => s + p.residualGbp, 0),
      unverified: true,
    };
    const applied: AppliedFilingStatus =
      requested === "mfj"
        ? "mfj"
        : requested === "mfs"
          ? "mfs"
          : mfs.residualGbp < mfj.residualGbp
            ? "mfs"
            : "mfj";
    const chosen = applied === "mfs" ? mfs : mfj;
    return {
      ukTax,
      usResidual: chosen.residualGbp,
      applied,
      mfj: mfj.residualGbp,
      mfs: mfs.residualGbp,
      unverified: chosen.unverified,
      wrappers,
    };
  };

  const net = (w: number): number => {
    const e = evaluate(w);
    return benefitsGross + w - e.ukTax - e.usResidual;
  };

  let withdrawal = 0;
  if (net(0) < spendingToday) {
    let hi = Math.max(1, spendingToday);
    for (let i = 0; i < 60 && net(hi) < spendingToday; i++) hi *= 2;
    let lo = 0;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (net(mid) >= spendingToday) hi = mid;
      else lo = mid;
    }
    withdrawal = hi;
  }

  const finalEval = evaluate(withdrawal);
  const need = spendingToday - benefitsGross;
  const grossUpFactor = need > 0 && withdrawal > need ? withdrawal / need : 1;

  const taxed = solveRequiredPortfolio(plan, {
    ...options,
    withdrawalGrossUp: grossUpFactor,
  });
  if (!taxed) return null;

  const used: { verifiedStatus: VerifiedStatus }[] = [UK_TAX_2026_27.incomeTax];
  if (finalEval.wrappers.has("sipp"))
    used.push(UK_TAX_2026_27.pension, UK_TAX_2026_27.pensionAccess);
  if (finalEval.wrappers.has("gia")) used.push(UK_TAX_2026_27.capitalGainsTax);
  if (people.some((p) => p.statePension > 0))
    used.push(UK_STATE_PENSION_2026_27.newStatePension);
  if (finalEval.applied !== "none") {
    used.push(
      US_TAX_2026.ordinaryBrackets,
      US_TAX_2026.standardDeduction,
      US_TAX_2026.foreignTaxCredit,
    );
    if (finalEval.wrappers.has("gia"))
      used.push(US_TAX_2026.longTermCapitalGains);
    if (finalEval.applied === "mfs")
      used.push(US_TAX_2026.ordinaryBracketsMfsAssumed);
  }
  const weakestStatus = weakestOf(used);

  const rep = (gbp: number) => gbp * reportingFromGbp;
  const usApplies = finalEval.applied !== "none";
  return {
    requiredPot: taxed.requiredPot,
    preTaxRequiredPot: preTax.requiredPot,
    grossUpFactor,
    successProbability: taxed.successProbability,
    threshold: taxed.threshold,
    rule4Percent: taxed.rule4Percent,
    rule3_5Percent: taxed.rule3_5Percent,
    firstYear: {
      netSpending: rep(spendingToday),
      stateBenefitsGross: rep(benefitsGross),
      grossWithdrawal: rep(withdrawal),
      ukTax: rep(finalEval.ukTax),
      usResidualTax: rep(finalEval.usResidual),
      totalTax: rep(finalEval.ukTax + finalEval.usResidual),
    },
    filing: {
      requested,
      applied: finalEval.applied,
      mfjResidualUs: finalEval.mfj === null ? null : rep(finalEval.mfj),
      mfsResidualUs: finalEval.mfs === null ? null : rep(finalEval.mfs),
    },
    usesUnverifiedFigures: weakestStatus !== "verified" || finalEval.unverified,
    weakestStatus,
    taxYearLabel: usApplies
      ? `UK ${TAX_AWARE_UK_YEAR} · US ${TAX_AWARE_US_YEAR}`
      : `UK ${TAX_AWARE_UK_YEAR}`,
    assumptions: TAX_AWARE_ASSUMPTIONS,
  };
}

export type SingleFilerInput = {
  /** Net spending wanted, GBP, today's money. */
  spendingToday: number;
  /** Gross benefit income, GBP, today's money. */
  statePension: number;
  socialSecurity: number;
  otherBenefits: number;
  age: number;
  usPerson: boolean;
  /** USD per GBP. */
  usdPerGbp: number;
  /** Balances (GBP) by wrapper; withdrawals are split in proportion. */
  buckets: readonly { wrapper: Wrapper | "untaxed"; weight: number }[];
};

export type SingleFilerResult = {
  /** GBP, today's money. */
  grossWithdrawal: number;
  ukTax: number;
  usResidualTax: number;
  totalTax: number;
  /** Gross withdrawal over the net withdrawal need (>= 1). */
  grossUpFactor: number;
  usesUnverifiedFigures: boolean;
  weakestStatus: VerifiedStatus;
};

/**
 * One year's tax for a single person (UK income tax/CGT, plus US tax as a single filer with the
 * UK tax credited when they are a US person), bisecting for the gross withdrawal that leaves
 * `spendingToday` after tax. Same engines and simplifications as the household solver.
 */
export function solveSingleFilerYear(
  input: SingleFilerInput,
): SingleFilerResult {
  const fx =
    Number.isFinite(input.usdPerGbp) && input.usdPerGbp > 0
      ? input.usdPerGbp
      : 1;
  const person: Person = {
    usPerson: input.usPerson,
    age: input.age,
    statePension: nn(input.statePension),
    socialSecurity: nn(input.socialSecurity),
    otherBenefits: nn(input.otherBenefits),
  };
  const spending = nn(input.spendingToday);
  const benefits =
    person.statePension + person.socialSecurity + person.otherBenefits;
  const allWeight = input.buckets.reduce((s, b) => s + nn(b.weight), 0);

  const evaluate = (withdrawal: number) => {
    const draws: Partial<Record<Wrapper, number>> = {};
    for (const b of input.buckets) {
      if (b.wrapper === "untaxed") continue;
      const share = allWeight > 0 ? (withdrawal * nn(b.weight)) / allWeight : 0;
      draws[b.wrapper] = (draws[b.wrapper] ?? 0) + share;
    }
    // With no recorded balances, treat the whole withdrawal as ordinary pension income.
    if (allWeight === 0) draws.sipp = withdrawal;
    const tax = taxPerson(person, draws, fx);
    const us = input.usPerson ? usResidual([tax], "single", fx) : null;
    return { tax, us };
  };
  const net = (w: number): number => {
    const e = evaluate(w);
    return benefits + w - e.tax.ukTax - (e.us?.residualGbp ?? 0);
  };

  let withdrawal = 0;
  if (net(0) < spending) {
    let hi = Math.max(1, spending);
    for (let i = 0; i < 60 && net(hi) < spending; i++) hi *= 2;
    let lo = 0;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (net(mid) >= spending) hi = mid;
      else lo = mid;
    }
    withdrawal = hi;
  }
  const final = evaluate(withdrawal);
  const usResidualTax = final.us?.residualGbp ?? 0;
  const need = spending - benefits;
  const used: { verifiedStatus: VerifiedStatus }[] = [UK_TAX_2026_27.incomeTax];
  if (final.tax.usedWrappers.has("sipp"))
    used.push(UK_TAX_2026_27.pension, UK_TAX_2026_27.pensionAccess);
  if (final.tax.usedWrappers.has("gia"))
    used.push(UK_TAX_2026_27.capitalGainsTax);
  if (person.statePension > 0)
    used.push(UK_STATE_PENSION_2026_27.newStatePension);
  if (input.usPerson) {
    used.push(
      US_TAX_2026.ordinaryBrackets,
      US_TAX_2026.standardDeduction,
      US_TAX_2026.foreignTaxCredit,
    );
    if (final.tax.usedWrappers.has("gia"))
      used.push(US_TAX_2026.longTermCapitalGains);
  }
  const weakestStatus = weakestOf(used);
  return {
    grossWithdrawal: withdrawal,
    ukTax: final.tax.ukTax,
    usResidualTax,
    totalTax: final.tax.ukTax + usResidualTax,
    grossUpFactor: need > 0 && withdrawal > need ? withdrawal / need : 1,
    usesUnverifiedFigures:
      weakestStatus !== "verified" || (final.us?.unverified ?? false),
    weakestStatus,
  };
}
