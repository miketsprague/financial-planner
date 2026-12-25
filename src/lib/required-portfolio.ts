import type { Plan } from "@/types";
import { inflationFactor, isValidProjectionProfile } from "./calculations";
import { householdRetirementInputs } from "./household";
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
  /**
   * Multiplier (>= 1) applied to every year's net withdrawal need (a negative net flow), so the
   * pot also funds tax on withdrawals. Defaults to 1 (no tax), the legacy pre-tax behaviour.
   */
  withdrawalGrossUp?: number;
};

/**
 * Solve for the retirement pot (today's money) that reaches the success
 * threshold under seeded Monte Carlo. This is the pre-tax primitive that
 * `solveTaxAwareRequiredPortfolio` (the solver every UI figure uses) builds on: tax enters only
 * through `withdrawalGrossUp`. Returns null for invalid plans/thresholds or when the threshold
 * cannot be reached.
 */
export function solveRequiredPortfolio(
  plan: Plan,
  options: SolveOptions = {},
): RequiredPortfolioResult | null {
  const threshold = options.threshold ?? DEFAULT_SUCCESS_THRESHOLD;
  const seed = options.seed ?? DEFAULT_MONTE_CARLO_SEED;
  const { profile, assumptions } = plan;
  if (!isValidProjectionProfile(profile)) return null;
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold >= 1)
    return null;

  const inputs = householdRetirementInputs(plan);
  if (!inputs) return null;
  const {
    expectedReturn,
    startAge: retirementAge,
    spendingToday: spendingBase,
    firstYearBenefits,
  } = inputs;
  let { netFlows } = inputs;

  const grossUp =
    Number.isFinite(options.withdrawalGrossUp) &&
    (options.withdrawalGrossUp ?? 1) > 1
      ? (options.withdrawalGrossUp as number)
      : 1;
  if (grossUp !== 1) {
    netFlows = netFlows.map((flow) => (flow < 0 ? flow * grossUp : flow));
  }

  const volatility = Number.isFinite(assumptions.returnVolatility)
    ? Math.min(0.6, Math.max(0, assumptions.returnVolatility))
    : 0;
  const runs = normalizeSimulationRuns(assumptions.simulationRuns);
  const yearsToRetirement = retirementAge - profile.currentAge;
  const retirementYears = netFlows.length;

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
    spendingBase - firstYearBenefits / retirementInflation,
  );

  return {
    requiredPot: high,
    successProbability: successAt(high),
    threshold,
    rule4Percent: (firstYearNeedToday * grossUp) / 0.04,
    rule3_5Percent: (firstYearNeedToday * grossUp) / 0.035,
    seed,
    runs,
  };
}
