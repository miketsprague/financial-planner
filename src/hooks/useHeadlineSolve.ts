import { useMemo } from "react";
import type { Plan } from "@/types";
import {
  solveTaxAwareRequiredPortfolio,
  type TaxAwareResult,
} from "@/lib/tax-aware-solver";

/** Solves the headline once (after tax) so the answer block and the workings share it; null if unsolvable. */
export function useHeadlineSolve(plan: Plan): TaxAwareResult | null {
  return useMemo(() => solveTaxAwareRequiredPortfolio(plan), [plan]);
}
