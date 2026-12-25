import type { Plan, ProjectionPoint } from "@/types";
import {
  computeAnnualSavings,
  computeNetWorth,
  projectPlan,
} from "./calculations";
import {
  computeHouseholdAnnualSavings,
  computeHouseholdNetWorth,
  projectHousehold,
} from "./household";

/**
 * Household-aware facade used by the UI: a plan with a household always
 * yields household numbers, never the primary person's alone.
 */
export function projectForPlan(plan: Plan): ProjectionPoint[] {
  return plan.household ? projectHousehold(plan) : projectPlan(plan);
}

export function netWorthForPlan(plan: Plan): number {
  return plan.household
    ? computeHouseholdNetWorth(plan)
    : computeNetWorth(plan);
}

export function annualSavingsForPlan(plan: Plan): number {
  return plan.household
    ? computeHouseholdAnnualSavings(plan)
    : computeAnnualSavings(plan);
}
