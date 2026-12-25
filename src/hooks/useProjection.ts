"use client";

import { useMemo } from "react";
import type { MonteCarloResult, Plan, ProjectionPoint } from "@/types";
import { projectForPlan } from "@/lib/plan-engine";
import { runMonteCarloSimulation } from "@/lib/monte-carlo";

export type UseProjectionReturn = {
  projection: ProjectionPoint[];
  monteCarlo: MonteCarloResult;
};

/** Memoised deterministic projection and Monte Carlo simulation for a plan
 * (the household's when the plan has one). */
export function useProjection(plan: Plan): UseProjectionReturn {
  const projection = useMemo(() => projectForPlan(plan), [plan]);
  const monteCarlo = useMemo(() => runMonteCarloSimulation(plan), [plan]);

  return { projection, monteCarlo };
}
