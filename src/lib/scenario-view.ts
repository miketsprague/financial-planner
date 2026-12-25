import type { Currency, Plan } from "@/types";
import { computeHeadlineFigures } from "./headline";
import { householdRetirementAge } from "./household";
import { projectForPlan } from "./plan-engine";
import { runMonteCarloSimulation } from "./monte-carlo";
import { solveTaxAwareRequiredPortfolio } from "./tax-aware-solver";
import type { Scenario } from "./scenarios";

export const SCENARIOS_STORAGE_KEY = "financial-planner:scenarios:v1";

export type ScenarioRow = {
  id: string;
  name: string;
  currency: Currency;
  /** Pot needed at retirement in today's money; null when unsolvable. */
  requiredPot: number | null;
  /** Monte Carlo success probability, 0–1. */
  successProbability: number;
  /** Projected balance at retirement in today's money; null when unavailable. */
  projected: number | null;
  /** projected − requiredPot (negative is a shortfall); null when either is unavailable. */
  gap: number | null;
  retirementAge: number;
};

/** Headline-style figures for one plan, on the same basis as the dashboard hero (today's money, after tax). */
export function summarisePlan(
  id: string,
  name: string,
  plan: Plan,
): ScenarioRow {
  const required = solveTaxAwareRequiredPortfolio(plan);
  const retirementAge = householdRetirementAge(plan);
  const balance =
    projectForPlan(plan).find((p) => p.age === retirementAge)?.closingBalance ??
    null;
  const figures = computeHeadlineFigures(
    plan,
    required?.requiredPot ?? 0,
    balance,
    "todays",
  );
  return {
    id,
    name,
    currency: plan.profile.reportingCurrency,
    requiredPot: required?.requiredPot ?? null,
    successProbability: runMonteCarloSimulation(plan).successProbability,
    projected: figures.projected,
    gap: required ? figures.difference : null,
    retirementAge,
  };
}

export function summariseScenarios(
  baseline: Plan,
  scenarios: Scenario[],
): { baseline: ScenarioRow; scenarios: ScenarioRow[] } {
  return {
    baseline: summarisePlan("baseline", "Current plan", baseline),
    scenarios: scenarios.map((s) => summarisePlan(s.id, s.name, s.plan)),
  };
}

export type ScenarioDelta = {
  requiredPot: number | null;
  /** Change in success probability (fraction points, e.g. -0.05). */
  successProbability: number;
};

/**
 * Differences of a scenario versus the baseline. Money deltas are only meaningful in a
 * single currency, so they are null when the scenario reports in a different one.
 */
export function deltaVsBaseline(
  baseline: ScenarioRow,
  row: ScenarioRow,
): ScenarioDelta {
  const comparable =
    baseline.currency === row.currency &&
    baseline.requiredPot !== null &&
    row.requiredPot !== null;
  return {
    requiredPot: comparable ? row.requiredPot! - baseline.requiredPot! : null,
    successProbability: row.successProbability - baseline.successProbability,
  };
}
