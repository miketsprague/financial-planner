// Pure withdrawal-order engine: funds an after-tax spending target from account wrappers under
// selectable strategies and compares after-tax outcomes in BOTH countries. Built on wrapper-tax.ts
// (and so on the UK/US engines and tax-config.ts). Single tax year, today's money, educational only.
import { calculateUsFederalTax } from "./us-federal-tax";
import {
  calculateWithdrawal,
  isaAnnualUsTax,
  ukMinimumAccessAge,
  type Wrapper,
  type WrapperWarning,
  type WithdrawalInput,
} from "./wrapper-tax";
import { UK_TAX_2026_27, US_TAX_2026 } from "./tax-config";

export type WithdrawalStrategy =
  | "proportional"
  | "taxable-first"
  | "bracket-filling"
  | "roth-ladder";

export const WITHDRAWAL_STRATEGIES: readonly WithdrawalStrategy[] = [
  "proportional",
  "taxable-first",
  "bracket-filling",
  "roth-ladder",
];

export type WithdrawalOrderWarning =
  | WrapperWarning
  | "uk-60-percent-zone"
  | "uk-pa-taper"
  | "sipp-not-yet-accessible"
  | "roth-conversion-us-only"
  | "roth-conversion-not-applicable"
  | "isa-pfic-constrained-funds";

export type WithdrawalOrderInput = {
  /** Balance per wrapper, in GBP. Missing wrappers are treated as 0. */
  balances: Partial<Record<Wrapper, number>>;
  /** After-tax spending target for the year, in GBP. */
  targetNet: number;
  age: number;
  residence: "uk" | "us";
  /** US citizen / green-card holder: taxed by the US on worldwide income even when UK-resident. */
  usPerson: boolean;
  usdPerGbp: number;
  usFilingStatus?: "single" | "mfj" | "mfs";
  /** Other taxable ordinary income this year (GBP), e.g. State Pension. */
  otherOrdinaryIncome?: number;
  /** GIA: share of a withdrawal that is capital gain (0-1). Defaults to 0. */
  gainFraction?: number;
  /** ISA: share of a withdrawal that is growth, which the US taxes annually (0-1). Defaults to 0. */
  isaGrowthFraction?: number;
  /** SIPP: UK Lump Sum Allowance already used (GBP). */
  lumpSumAllowanceUsed?: number;
  /** Date of the withdrawal (ISO), used for the UK pension access age. */
  onDate?: string;
  /** Override the bracket-filling ceiling on total ordinary income (GBP). */
  ordinaryCeiling?: number;
};

export type TaxView = { totalTax: number; net: number };

export type StrategyOutcome = {
  strategy: WithdrawalStrategy;
  /** Gross drawn per wrapper (GBP). */
  draws: Partial<Record<Wrapper, number>>;
  /** IRA/401k balance converted to Roth (roth-ladder only). */
  rothConversion: number;
  gross: number;
  ukTax: number;
  usResidualTax: number;
  /** Included in `usResidualTax`: US tax on the Roth conversion (no UK tax arises on it). */
  conversionTax: number;
  totalTax: number;
  /** After-tax spending funded (after conversion tax). */
  net: number;
  /** Target not funded even after drawing every accessible balance. */
  shortfall: number;
  /** The same draws taxed as a UK-resident non-US person. */
  ukView: TaxView;
  /** The same draws taxed as a US-resident person (ISA treated as US-taxable). */
  usView: TaxView;
  warnings: readonly WithdrawalOrderWarning[];
};

export type WithdrawalComparison = {
  outcomes: readonly StrategyOutcome[];
  /** Lowest total tax among strategies that fully fund the target, for each view. */
  best: {
    selected: WithdrawalStrategy | null;
    uk: WithdrawalStrategy | null;
    us: WithdrawalStrategy | null;
  };
  assumptions: readonly string[];
};

export const WITHDRAWAL_ORDER_ASSUMPTIONS: readonly string[] = [
  "Single tax year in today's money; the future-tax benefit of Roth conversions and bracket filling is not modelled, so a lower tax this year is not proof of a better lifetime outcome.",
  "Roth conversions create US-only tax (UK tax on the conversion is not modelled) and the conversion tax is paid from the spending pot.",
  "ISA withdrawals are tax-free in the UK but the US taxes ISA growth annually; UK funds may be PFICs (Form 8621), which is flagged and NOT modelled.",
  "Bracket-filling ceilings stay below the UK £100,000 taper threshold to avoid the 60% effective rate; US ceiling is the top of the 12% bracket.",
  "SIPP is excluded until the UK minimum pension access age; the 2028 rise is unverified in config.",
  "Safe-withdrawal-rate benchmarks are US-based and are a cross-check only, not UK-specific evidence.",
  "Not tax, legal or financial advice.",
];

const ORDINARY_WRAPPERS: readonly Wrapper[] = ["sipp", "401k", "ira"];
const ALL_WRAPPERS: readonly Wrapper[] = [
  "gia",
  "isa",
  "sipp",
  "401k",
  "ira",
  "roth",
];

const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;
const nn = (n: number | undefined): number => Math.max(0, n ?? 0);

type Tranche = { wrapper: Wrapper; cap: number };
type Draws = Partial<Record<Wrapper, number>>;
type Profile = { residence: "uk" | "us"; usPerson: boolean };

function usableBalances(
  input: WithdrawalOrderInput,
  warnings: Set<WithdrawalOrderWarning>,
): Record<Wrapper, number> {
  const onDate = input.onDate ?? "2026-12-24";
  const out = {} as Record<Wrapper, number>;
  for (const w of ALL_WRAPPERS) out[w] = nn(input.balances[w]);
  if (input.age < ukMinimumAccessAge(onDate) && out.sipp > 0) {
    out.sipp = 0;
    warnings.add("sipp-not-yet-accessible");
  }
  return out;
}

/** Total ordinary-income ceiling that bracket filling draws up to, in GBP. */
export function bracketFillCeiling(input: WithdrawalOrderInput): number {
  if (input.ordinaryCeiling !== undefined) return nn(input.ordinaryCeiling);
  const ukCeiling = Math.min(
    UK_TAX_2026_27.incomeTax.values.personalAllowance +
      UK_TAX_2026_27.incomeTax.values.basicRateBand,
    UK_TAX_2026_27.incomeTax.values.taperThreshold,
  );
  const status = input.usFilingStatus ?? "single";
  const brackets =
    status === "mfs"
      ? US_TAX_2026.ordinaryBracketsMfsAssumed.values
      : US_TAX_2026.ordinaryBrackets.values[status];
  const top12 = brackets.find((b) => b.rate === 0.22)?.over ?? 0;
  const usCeiling =
    (top12 + US_TAX_2026.standardDeduction.values[status]) / input.usdPerGbp;
  const ukTaxed = input.residence === "uk";
  const usTaxed = input.usPerson || input.residence === "us";
  if (ukTaxed && usTaxed) return Math.min(ukCeiling, usCeiling);
  return usTaxed ? usCeiling : ukCeiling;
}

type Evaluation = {
  ukTax: number;
  usResidualTax: number;
  conversionTax: number;
  net: number;
  warnings: Set<WithdrawalOrderWarning>;
};

function evaluate(
  input: WithdrawalOrderInput,
  draws: Draws,
  conversion: number,
  profile: Profile,
): Evaluation {
  const other = nn(input.otherOrdinaryIncome);
  const fx = input.usdPerGbp;
  const status = input.usFilingStatus ?? "single";
  const usTaxed = profile.usPerson || profile.residence === "us";
  const warnings = new Set<WithdrawalOrderWarning>();
  const common = {
    age: input.age,
    residence: profile.residence,
    usPerson: profile.usPerson,
    usdPerGbp: fx,
    usFilingStatus: status,
    gainFraction: input.gainFraction,
    lumpSumAllowanceUsed: input.lumpSumAllowanceUsed,
    onDate: input.onDate,
  } satisfies Partial<WithdrawalInput>;

  let ordinary = other;
  let ukTax = 0;
  let usResidual = 0;
  let gross = 0;
  const order: Wrapper[] = [...ORDINARY_WRAPPERS, "gia", "isa", "roth"];
  for (const wrapper of order) {
    const amount = nn(draws[wrapper]);
    if (amount <= 0) continue;
    const r = calculateWithdrawal({
      ...common,
      wrapper,
      gross: amount,
      otherOrdinaryIncome: ordinary,
    });
    gross += amount;
    ukTax += r.ukTax;
    usResidual += r.usResidualTax;
    for (const w of r.warnings) warnings.add(w);
    if (ORDINARY_WRAPPERS.includes(wrapper))
      ordinary += amount - r.taxFreeLumpSum;
    if (wrapper === "isa" && usTaxed) {
      usResidual += isaAnnualUsTax({
        interestGbp: 0,
        gainsGbp: amount * Math.min(1, nn(input.isaGrowthFraction)),
        otherOrdinaryIncomeGbp: ordinary,
        usdPerGbp: fx,
        usFilingStatus: status,
      });
      warnings.add("isa-pfic-constrained-funds");
    }
  }

  let conversionTax = 0;
  if (conversion > 0) {
    if (usTaxed) {
      const us = (n: number) =>
        calculateUsFederalTax({ filingStatus: status, ordinaryIncome: n * fx })
          .totalTax;
      conversionTax = (us(ordinary + conversion) - us(ordinary)) / fx;
      usResidual += conversionTax;
      warnings.add("roth-conversion-us-only");
    }
  }

  if (profile.residence === "uk") {
    const { taperThreshold, taperEnd } = UK_TAX_2026_27.incomeTax.values;
    if (ordinary > taperThreshold && ordinary < taperEnd) {
      warnings.add("uk-60-percent-zone");
      warnings.add("uk-pa-taper");
    }
  }

  return {
    ukTax,
    usResidualTax: usResidual,
    conversionTax,
    net: gross - ukTax - usResidual,
    warnings,
  };
}

function fill(tranches: readonly Tranche[], total: number): Draws {
  const draws: Draws = {};
  let remaining = total;
  for (const { wrapper, cap } of tranches) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, cap);
    if (take <= 0) continue;
    draws[wrapper] = (draws[wrapper] ?? 0) + take;
    remaining -= take;
  }
  return draws;
}

function buildTranches(
  strategy: WithdrawalStrategy,
  bal: Record<Wrapper, number>,
  input: WithdrawalOrderInput,
): Tranche[] {
  if (strategy === "proportional") return []; // handled by scaling in plan()
  if (strategy === "taxable-first") {
    return (["gia", "isa", "sipp", "401k", "ira", "roth"] as Wrapper[]).map(
      (wrapper) => ({ wrapper, cap: bal[wrapper] }),
    );
  }
  const room = Math.max(
    0,
    bracketFillCeiling(input) - nn(input.otherOrdinaryIncome),
  );
  const { taxFreeLumpSumRate, lumpSumAllowance } =
    UK_TAX_2026_27.pension.values;
  const sippLsaCovers =
    lumpSumAllowance - nn(input.lumpSumAllowanceUsed) >=
    bal.sipp * taxFreeLumpSumRate;
  const taxableShare = (w: Wrapper): number =>
    w === "sipp" && sippLsaCovers ? 1 - taxFreeLumpSumRate : 1;
  const fillTranches: Tranche[] = [];
  let roomLeft = room;
  for (const wrapper of ORDINARY_WRAPPERS) {
    const cap = Math.min(bal[wrapper], roomLeft / taxableShare(wrapper));
    fillTranches.push({ wrapper, cap });
    roomLeft -= cap * taxableShare(wrapper);
  }
  return [
    ...fillTranches,
    ...(["gia", "isa", "roth"] as Wrapper[]).map((wrapper) => ({
      wrapper,
      cap: bal[wrapper],
    })),
    ...ORDINARY_WRAPPERS.map((wrapper) => ({
      wrapper,
      cap:
        bal[wrapper] -
        (fillTranches.find((t) => t.wrapper === wrapper)?.cap ?? 0),
    })),
  ];
}

function plan(
  strategy: WithdrawalStrategy,
  bal: Record<Wrapper, number>,
  input: WithdrawalOrderInput,
  total: number,
): { draws: Draws; conversion: number } {
  const sumBal = ALL_WRAPPERS.reduce((s, w) => s + bal[w], 0);
  if (strategy === "proportional") {
    const draws: Draws = {};
    if (sumBal > 0)
      for (const w of ALL_WRAPPERS)
        if (bal[w] > 0) draws[w] = (bal[w] * Math.min(total, sumBal)) / sumBal;
    return { draws, conversion: 0 };
  }
  const draws = fill(buildTranches(strategy, bal, input), total);
  if (strategy !== "roth-ladder") return { draws, conversion: 0 };
  const ordinaryDrawn = ORDINARY_WRAPPERS.reduce((s, w) => s + nn(draws[w]), 0);
  const room = Math.max(
    0,
    bracketFillCeiling(input) - nn(input.otherOrdinaryIncome) - ordinaryDrawn,
  );
  const convertible =
    bal["401k"] - nn(draws["401k"]) + (bal.ira - nn(draws.ira));
  const conversion =
    input.usPerson || input.residence === "us"
      ? Math.min(room, Math.max(0, convertible))
      : 0;
  return { draws, conversion };
}

function maxTotal(bal: Record<Wrapper, number>): number {
  return ALL_WRAPPERS.reduce((s, w) => s + bal[w], 0);
}

function runStrategy(
  strategy: WithdrawalStrategy,
  input: WithdrawalOrderInput,
): StrategyOutcome {
  const baseWarnings = new Set<WithdrawalOrderWarning>();
  const bal = usableBalances(input, baseWarnings);
  const profile: Profile = {
    residence: input.residence,
    usPerson: input.usPerson,
  };
  const target = nn(input.targetNet);
  const evalAt = (total: number) => {
    const { draws, conversion } = plan(strategy, bal, input, total);
    return {
      draws,
      conversion,
      ev: evaluate(input, draws, conversion, profile),
    };
  };

  const hi = maxTotal(bal);
  let chosen = evalAt(hi);
  const shortfall = Math.max(0, target - chosen.ev.net);
  if (shortfall <= 0.005) {
    let lo = 0;
    let top = hi;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + top) / 2;
      if (evalAt(mid).ev.net >= target) top = mid;
      else lo = mid;
    }
    chosen = evalAt(top);
  }

  const warnings = new Set<WithdrawalOrderWarning>([
    ...baseWarnings,
    ...chosen.ev.warnings,
  ]);
  if (
    strategy === "roth-ladder" &&
    chosen.conversion === 0 &&
    !(input.usPerson || input.residence === "us")
  )
    warnings.add("roth-conversion-not-applicable");

  const view = (p: Profile): TaxView => {
    const ev = evaluate(input, chosen.draws, chosen.conversion, p);
    return {
      totalTax: round2(ev.ukTax + ev.usResidualTax),
      net: round2(ev.net),
    };
  };
  const gross = Object.values(chosen.draws).reduce((s, n) => s + n, 0);
  const draws: Draws = {};
  for (const w of ALL_WRAPPERS)
    if ((chosen.draws[w] ?? 0) > 0) draws[w] = round2(chosen.draws[w] ?? 0);

  return {
    strategy,
    draws,
    rothConversion: round2(chosen.conversion),
    gross: round2(gross),
    ukTax: round2(chosen.ev.ukTax),
    usResidualTax: round2(chosen.ev.usResidualTax),
    conversionTax: round2(chosen.ev.conversionTax),
    totalTax: round2(chosen.ev.ukTax + chosen.ev.usResidualTax),
    net: round2(chosen.ev.net),
    shortfall: round2(shortfall > 0.005 ? shortfall : 0),
    ukView: view({ residence: "uk", usPerson: false }),
    usView: view({ residence: "us", usPerson: true }),
    warnings: [...warnings],
  };
}

function lowest(
  outcomes: readonly StrategyOutcome[],
  tax: (o: StrategyOutcome) => number,
): WithdrawalStrategy | null {
  const funded = outcomes.filter((o) => o.shortfall === 0);
  if (funded.length === 0) return null;
  return funded.reduce((a, b) => (tax(b) < tax(a) - 0.005 ? b : a)).strategy;
}

/** Runs every strategy against the same after-tax spending target and compares outcomes. */
export function compareWithdrawalStrategies(
  input: WithdrawalOrderInput,
  strategies: readonly WithdrawalStrategy[] = WITHDRAWAL_STRATEGIES,
): WithdrawalComparison {
  const outcomes = strategies.map((s) => runStrategy(s, input));
  return {
    outcomes,
    best: {
      selected: lowest(outcomes, (o) => o.totalTax),
      uk: lowest(outcomes, (o) => o.ukView.totalTax),
      us: lowest(outcomes, (o) => o.usView.totalTax),
    },
    assumptions: WITHDRAWAL_ORDER_ASSUMPTIONS,
  };
}
