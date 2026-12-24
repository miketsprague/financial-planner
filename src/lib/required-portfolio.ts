import type { Plan } from "@/types";
import {
  benefitIncomeAtAge,
  groupGoalsByAge,
  inflationFactor,
  isValidProjectionProfile,
} from "./calculations";
import { convertToReportingCurrency, normalizeRate } from "./currency";
import {
  DEFAULT_MONTE_CARLO_SEED,
  createRng,
  nextGaussian,
  normalizeSimulationRuns,
} from "./monte-carlo";

export const DEFAULT_SUCCESS_THRESHOLD = 0.9;

const SEARCH_ITERATIONS = 40;
const MAX_POT = 1e12;

export type RequiredPortfolioResult = {
  /** Pot needed at retirement age, in today's money. */
  requiredPot: number;
  /** Monte Carlo success probability (0–1) at `requiredPot`. */
  successProbability: number;
  threshold: number;
  /** First-year retirement spending (today's money, net of benefits) / 4%. */
  rule4Percent: number;
  /** As above / 3.5%. */
  rule3_5Percent: number;
  seed: number;
  runs: number;
};

export type SolveOptions = {
  threshold?: number;
  seed?: number;
};

/**
 * Solve for the retirement pot (today's money) that reaches the success
 * threshold under seeded Monte Carlo. Tax is not modelled. Returns null for
 * invalid plans/thresholds or when the threshold cannot be reached.
 */
export function solveRequiredPortfolio(
  plan: Plan,
  options: SolveOptions = {},
): RequiredPortfolioResult | null {
  const threshold = options.threshold ?? DEFAULT_SUCCESS_THRESHOLD;
  const seed = options.seed ?? DEFAULT_MONTE_CARLO_SEED;
  const { profile, cashFlow, accounts, goals, benefits, assumptions } = plan;
  if (!isValidProjectionProfile(profile)) return null;
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold >= 1)
    return null;

  const currency = profile.reportingCurrency;
  const convert = (
    amount: number,
    from: Plan["accounts"][number]["currency"],
  ) =>
    convertToReportingCurrency(amount, from, currency, assumptions.gbpPerUsd);

  const balances = accounts.map((a) => convert(a.balance, a.currency));
  const totalBalance = balances.reduce((s, b) => s + b, 0);
  const returns = accounts.map((a) => normalizeRate(a.expectedReturn, -1, 1));
  let expectedReturn = 0;
  if (accounts.length > 0) {
    expectedReturn =
      totalBalance > 0
        ? returns.reduce((s, r, i) => s + r * balances[i], 0) / totalBalance
        : returns.reduce((s, r) => s + r, 0) / returns.length;
  }

  const volatility = Number.isFinite(assumptions.returnVolatility)
    ? Math.min(0.6, Math.max(0, assumptions.returnVolatility))
    : 0;
  const runs = normalizeSimulationRuns(assumptions.simulationRuns);
  const yearsToRetirement = profile.retirementAge - profile.currentAge;
  const retirementYears = profile.planningAge - profile.retirementAge + 1;

  const spendingBase = convert(
    cashFlow.retirementSpending.amount,
    cashFlow.retirementSpending.currency,
  );
  const goalsByAge = groupGoalsByAge(goals, convert);

  // Net nominal cash flow (benefits + goals - spending) for each retirement year.
  const netFlows: number[] = [];
  for (let i = 0; i < retirementYears; i++) {
    const age = profile.retirementAge + i;
    const spending =
      spendingBase *
      inflationFactor(assumptions.inflationRate, yearsToRetirement + i);
    const goal = goalsByAge.get(age) ?? { income: 0, expense: 0 };
    netFlows.push(
      benefitIncomeAtAge(benefits, age, convert) +
        goal.income -
        goal.expense -
        spending,
    );
  }

  const rng = createRng(seed);
  const shocks: number[][] = [];
  for (let run = 0; run < runs; run++) {
    shocks.push(
      Array.from(
        { length: retirementYears },
        () => nextGaussian(rng) * volatility,
      ),
    );
  }

  const retirementInflation = inflationFactor(
    assumptions.inflationRate,
    yearsToRetirement,
  );

  const successAt = (potToday: number): number => {
    const startNominal = potToday * retirementInflation;
    let successes = 0;
    for (const path of shocks) {
      let balance = startNominal;
      let ok = true;
      for (let i = 0; i < retirementYears; i++) {
        balance =
          balance * (1 + Math.max(-1, expectedReturn + path[i])) + netFlows[i];
        if (balance <= 0) {
          ok = false;
          break;
        }
      }
      if (ok) successes += 1;
    }
    return successes / runs;
  };

  let high = Math.max(1, spendingBase);
  while (successAt(high) < threshold) {
    high *= 2;
    if (high > MAX_POT) return null;
  }
  let low = 0;
  for (let i = 0; i < SEARCH_ITERATIONS; i++) {
    const mid = (low + high) / 2;
    if (successAt(mid) >= threshold) high = mid;
    else low = mid;
  }

  const firstYearNeedToday = Math.max(
    0,
    spendingBase -
      benefitIncomeAtAge(benefits, profile.retirementAge, convert) /
        retirementInflation,
  );

  return {
    requiredPot: high,
    successProbability: successAt(high),
    threshold,
    rule4Percent: firstYearNeedToday / 0.04,
    rule3_5Percent: firstYearNeedToday / 0.035,
    seed,
    runs,
  };
}
