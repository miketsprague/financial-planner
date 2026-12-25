import type { Plan } from "@/types";
import { isValidProjectionProfile } from "./calculations";
import { normalizeGbpPerUsd } from "./currency";
import { runMonteCarloSimulation } from "./monte-carlo";
import { DEFAULT_SUCCESS_THRESHOLD } from "./required-portfolio";
import { solveTaxAwareRequiredPortfolio } from "./tax-aware-solver";

/** Years either side of the planned retirement age shown in the table. */
export const RETIREMENT_AGE_WINDOW_YEARS = 5;
/** Illustrative stress steps, not forecasts. */
export const SPENDING_STEPS = [-0.2, -0.1, 0.1, 0.2] as const;
export const RETURN_STEPS = [-0.02, -0.01, 0.01, 0.02] as const;
export const FX_STEPS = [-0.15, -0.1, 0.1, 0.15] as const;

export type RetirementAgeRow = {
  age: number;
  /** Monte Carlo success probability, 0–1. */
  successProbability: number;
  /** Required pot at that retirement age in today's money; null if unsolvable. */
  requiredPot: number | null;
  meetsThreshold: boolean;
  isPlanned: boolean;
};

export type RetirementAgeTable = {
  threshold: number;
  rows: RetirementAgeRow[];
  /** First listed age whose success probability is at or above the threshold; null if none. */
  earliestAge: number | null;
};

export type SensitivityKind = "spending" | "return" | "fx";

export type SensitivityRow = {
  kind: SensitivityKind;
  /** Spending/FX: fractional change; return: absolute change in annual return. */
  delta: number;
  requiredPot: number | null;
  /** Change versus the base required pot; null when either is unsolvable. */
  potChange: number | null;
  successProbability: number;
};

export type SensitivityResult = {
  baseRequiredPot: number | null;
  baseSuccessProbability: number;
  rows: SensitivityRow[];
};

/**
 * A calculation split into small independent jobs so a caller can yield to the
 * browser between them; `result()` is valid once every job has run.
 */
export type Staged<R> = { jobs: (() => void)[]; result: () => R };

/** Run every job of a staged calculation synchronously. */
export function runStaged<R>(staged: Staged<R>): R {
  for (const job of staged.jobs) job();
  return staged.result();
}

function isValidThreshold(threshold: number): boolean {
  return Number.isFinite(threshold) && threshold > 0 && threshold < 1;
}

/**
 * Staged form of {@link buildRetirementAgeTable}: one job per retirement age.
 * Returns null for invalid plans or thresholds.
 */
export function stageRetirementAgeTable(
  plan: Plan,
  threshold: number = DEFAULT_SUCCESS_THRESHOLD,
): Staged<RetirementAgeTable> | null {
  if (!isValidProjectionProfile(plan.profile) || !isValidThreshold(threshold))
    return null;

  const planned = plan.profile.retirementAge;
  const rows: RetirementAgeRow[] = [];
  const jobs: (() => void)[] = [];
  for (
    let age = planned - RETIREMENT_AGE_WINDOW_YEARS;
    age <= planned + RETIREMENT_AGE_WINDOW_YEARS;
    age++
  ) {
    const variant = structuredClone(plan);
    variant.profile.retirementAge = age;
    if (!isValidProjectionProfile(variant.profile)) continue;
    jobs.push(() => {
      const successProbability =
        runMonteCarloSimulation(variant).successProbability;
      rows.push({
        age,
        successProbability,
        requiredPot:
          solveTaxAwareRequiredPortfolio(variant, { threshold })?.requiredPot ??
          null,
        meetsThreshold: successProbability >= threshold,
        isPlanned: age === planned,
      });
    });
  }
  return {
    jobs,
    result: () => ({
      threshold,
      rows,
      earliestAge: rows.find((r) => r.meetsThreshold)?.age ?? null,
    }),
  };
}

/**
 * Success probability and required pot for each retirement age within ±5 years
 * of the plan's (ages that make the profile invalid are skipped). Highlights the
 * first age meeting `threshold`. Returns null for invalid plans or thresholds.
 */
export function buildRetirementAgeTable(
  plan: Plan,
  threshold: number = DEFAULT_SUCCESS_THRESHOLD,
): RetirementAgeTable | null {
  const staged = stageRetirementAgeTable(plan, threshold);
  return staged ? runStaged(staged) : null;
}

function applyDelta(plan: Plan, kind: SensitivityKind, delta: number): Plan {
  const next = structuredClone(plan);
  if (kind === "spending") {
    next.cashFlow.retirementSpending.amount *= 1 + delta;
  } else if (kind === "return") {
    const { partner, jointAccounts } = next.household;
    for (const account of [
      ...next.accounts,
      ...(partner?.accounts ?? []),
      ...jointAccounts,
    ])
      account.expectedReturn += delta;
  } else {
    next.assumptions.gbpPerUsd = normalizeGbpPerUsd(
      plan.assumptions.gbpPerUsd * (1 + delta),
    );
  }
  return next;
}

/**
 * Staged form of {@link buildSensitivity}: one job for the base case and one
 * per stress step. Returns null for invalid plans or thresholds.
 */
export function stageSensitivity(
  plan: Plan,
  threshold: number = DEFAULT_SUCCESS_THRESHOLD,
): Staged<SensitivityResult> | null {
  if (!isValidProjectionProfile(plan.profile) || !isValidThreshold(threshold))
    return null;

  let baseRequiredPot: number | null = null;
  let baseSuccessProbability = 0;
  const steps: [SensitivityKind, readonly number[]][] = [
    ["spending", SPENDING_STEPS],
    ["return", RETURN_STEPS],
    ["fx", FX_STEPS],
  ];
  const stepRows = new Map<string, SensitivityRow>();
  const jobs: (() => void)[] = [
    () => {
      baseRequiredPot =
        solveTaxAwareRequiredPortfolio(plan, { threshold })?.requiredPot ??
        null;
      baseSuccessProbability = runMonteCarloSimulation(plan).successProbability;
    },
  ];
  for (const [kind, deltas] of steps) {
    for (const delta of deltas) {
      jobs.push(() => {
        const variant = applyDelta(plan, kind, delta);
        const requiredPot =
          solveTaxAwareRequiredPortfolio(variant, { threshold })?.requiredPot ??
          null;
        stepRows.set(`${kind}:${delta}`, {
          kind,
          delta,
          requiredPot,
          potChange: null,
          successProbability:
            runMonteCarloSimulation(variant).successProbability,
        });
      });
    }
  }
  return {
    jobs,
    result: () => ({
      baseRequiredPot,
      baseSuccessProbability,
      rows: steps.flatMap(([kind, deltas]) =>
        deltas.map((delta) => {
          const row = stepRows.get(`${kind}:${delta}`)!;
          return {
            ...row,
            potChange:
              row.requiredPot === null || baseRequiredPot === null
                ? null
                : row.requiredPot - baseRequiredPot,
          };
        }),
      ),
    }),
  };
}

/**
 * How the required pot and success probability move when retirement spending,
 * expected returns or the GBP/USD rate change. Same seed throughout, so
 * differences come from inputs. Returns null for invalid plans or thresholds.
 */
export function buildSensitivity(
  plan: Plan,
  threshold: number = DEFAULT_SUCCESS_THRESHOLD,
): SensitivityResult | null {
  const staged = stageSensitivity(plan, threshold);
  return staged ? runStaged(staged) : null;
}
