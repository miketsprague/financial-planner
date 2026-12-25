import type { Plan } from "@/types";
import { isValidProjectionProfile } from "./calculations";
import { normalizePlan } from "./household";
import { normalizeGbpPerUsd } from "./currency";
import { runMonteCarloSimulation } from "./monte-carlo";
import { isValidPlan } from "./plan-storage";
import { projectForPlan } from "./plan-engine";
import { estimateSocialSecurity } from "./state-benefits";
import { solveTaxAwareRequiredPortfolio } from "./tax-aware-solver";

export const SCENARIO_FILE_KIND = "financial-planner-scenarios";
export const SCENARIO_FILE_VERSION = 1;
export const MAX_SCENARIOS = 6;

/** GBP weakening by this fraction against USD (preset "GBP −15%"). Illustrative stress, not a forecast. */
export const GBP_SHOCK_FRACTION = 0.15;
export const DEFAULT_RETIRE_SHIFT_YEARS = 2;

export type Scenario = { id: string; name: string; plan: Plan };

export type ScenarioPreset =
  | { kind: "retire-earlier"; years?: number }
  | { kind: "retire-later"; years?: number }
  | { kind: "gbp-weakens" }
  | { kind: "move-to-us" }
  /** The plan without its dated home sale/purchase events, to compare against the move. */
  | { kind: "stay-put" }
  | {
      kind: "ss-claim-age";
      claimAge: number;
      /** Monthly benefit at `claimAge` from the user's SSA statement; claiming adjustments are unverified. */
      monthlyBenefit: number;
    };

export type ScenarioSummary = {
  id: string;
  name: string;
  /** Required retirement pot in today's money at the plan's reporting currency; null if unsolvable/invalid. */
  requiredPot: number | null;
  /** Monte Carlo success probability, 0–1. */
  successProbability: number;
  balanceByAge: { age: number; balance: number }[];
};

const clone = <T>(value: T): T => structuredClone(value);

/**
 * Apply a preset what-if to a copy of `plan`. Returns null when the preset is not
 * applicable (e.g. invalid ages, or no enabled US Social Security benefit to adjust).
 */
export function applyPreset(plan: Plan, preset: ScenarioPreset): Plan | null {
  const next = clone(plan);
  switch (preset.kind) {
    case "retire-earlier":
    case "retire-later": {
      const years = preset.years ?? DEFAULT_RETIRE_SHIFT_YEARS;
      if (!Number.isInteger(years) || years <= 0) return null;
      next.profile.retirementAge +=
        preset.kind === "retire-earlier" ? -years : years;
      return isValidProjectionProfile(next.profile) ? next : null;
    }
    case "gbp-weakens": {
      next.assumptions.gbpPerUsd = normalizeGbpPerUsd(
        plan.assumptions.gbpPerUsd / (1 - GBP_SHOCK_FRACTION),
      );
      return next;
    }
    case "move-to-us": {
      // Simplified: re-bases reporting in USD only. Residual tax/healthcare differences are not modelled here.
      next.profile.reportingCurrency = "USD";
      return next;
    }
    case "stay-put": {
      if (!plan.lifeEvents?.length) return null;
      next.lifeEvents = [];
      return next;
    }
    case "ss-claim-age": {
      const ss = next.benefits.find(
        (b) => b.kind === "us-social-security" && b.enabled,
      );
      if (!ss) return null;
      try {
        const est = estimateSocialSecurity(
          preset.monthlyBenefit,
          preset.claimAge,
        );
        ss.startAge = est.claimAge;
        ss.annualAmount = est.annual;
        ss.currency = "USD";
      } catch {
        return null;
      }
      return next;
    }
  }
}

export function presetLabel(preset: ScenarioPreset): string {
  switch (preset.kind) {
    case "retire-earlier":
      return `Retire ${preset.years ?? DEFAULT_RETIRE_SHIFT_YEARS} years earlier`;
    case "retire-later":
      return `Retire ${preset.years ?? DEFAULT_RETIRE_SHIFT_YEARS} years later`;
    case "gbp-weakens":
      return `GBP −${GBP_SHOCK_FRACTION * 100}% vs USD`;
    case "move-to-us":
      return "Move to the US";
    case "stay-put":
      return "Stay put (no home sale or purchase)";
    case "ss-claim-age":
      return `Claim Social Security at ${preset.claimAge}`;
  }
}

/** Create a named scenario from a preset; null when the preset does not apply. */
export function createPresetScenario(
  id: string,
  base: Plan,
  preset: ScenarioPreset,
): Scenario | null {
  const plan = applyPreset(base, preset);
  return plan ? { id, name: presetLabel(preset), plan } : null;
}

export function cloneScenario(
  scenarios: Scenario[],
  sourceId: string,
  newId: string,
): Scenario[] {
  const source = scenarios.find((s) => s.id === sourceId);
  if (!source || scenarios.length >= MAX_SCENARIOS) return scenarios;
  return [
    ...scenarios,
    { id: newId, name: `${source.name} (copy)`, plan: clone(source.plan) },
  ];
}

export function renameScenario(
  scenarios: Scenario[],
  id: string,
  name: string,
): Scenario[] {
  const trimmed = name.trim();
  if (!trimmed) return scenarios;
  return scenarios.map((s) => (s.id === id ? { ...s, name: trimmed } : s));
}

export function updateScenarioPlan(
  scenarios: Scenario[],
  id: string,
  plan: Plan,
): Scenario[] {
  return scenarios.map((s) => (s.id === id ? { ...s, plan } : s));
}

export function removeScenario(scenarios: Scenario[], id: string): Scenario[] {
  return scenarios.filter((s) => s.id !== id);
}

/** Side-by-side metrics for each scenario, all with the default seed so differences are due to inputs. */
export function compareScenarios(scenarios: Scenario[]): ScenarioSummary[] {
  return scenarios.map(({ id, name, plan }) => ({
    id,
    name,
    requiredPot: solveTaxAwareRequiredPortfolio(plan)?.requiredPot ?? null,
    successProbability: runMonteCarloSimulation(plan).successProbability,
    balanceByAge: projectForPlan(plan).map((p) => ({
      age: p.age,
      balance: p.closingBalance,
    })),
  }));
}

export function serializeScenarios(scenarios: Scenario[]): string {
  return JSON.stringify(
    {
      kind: SCENARIO_FILE_KIND,
      version: SCENARIO_FILE_VERSION,
      scenarios,
    },
    null,
    2,
  );
}

export type ScenarioParseResult =
  | { ok: true; scenarios: Scenario[] }
  | { ok: false; error: string };

export function parseScenarios(raw: string): ScenarioParseResult {
  const fail = (error: string): ScenarioParseResult => ({ ok: false, error });
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fail("That file is not valid JSON.");
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as Record<string, unknown>).kind !== SCENARIO_FILE_KIND ||
    (parsed as Record<string, unknown>).version !== SCENARIO_FILE_VERSION
  ) {
    return fail("That file is not a supported scenarios export.");
  }
  const list = (parsed as Record<string, unknown>).scenarios;
  if (!Array.isArray(list) || list.length > MAX_SCENARIOS) {
    return fail(`Expected up to ${MAX_SCENARIOS} scenarios.`);
  }
  const scenarios: Scenario[] = [];
  const ids = new Set<string>();
  for (const item of list) {
    const s = item as Partial<Scenario> | null;
    if (
      !s ||
      typeof s.id !== "string" ||
      typeof s.name !== "string" ||
      !s.name.trim() ||
      ids.has(s.id) ||
      !isValidPlan(s.plan)
    ) {
      return fail("A scenario in that file is invalid.");
    }
    ids.add(s.id);
    scenarios.push({ id: s.id, name: s.name, plan: normalizePlan(s.plan) });
  }
  return { ok: true, scenarios };
}
