import type { Plan, ProjectionPoint } from "@/types";
import {
  computeHouseholdAnnualSavings,
  computeHouseholdNetWorth,
  projectHousehold,
} from "./household";

/** Facade used by the UI: every plan is a household of one or two. */
export function projectForPlan(plan: Plan): ProjectionPoint[] {
  return projectHousehold(plan);
}

export function netWorthForPlan(plan: Plan): number {
  return computeHouseholdNetWorth(plan);
}

export function annualSavingsForPlan(plan: Plan): number {
  return computeHouseholdAnnualSavings(plan);
}
