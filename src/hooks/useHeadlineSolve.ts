import { useMemo } from "react";
import type { Plan } from "@/types";
import {
  solveRequiredPortfolio,
  type RequiredPortfolioResult,
} from "@/lib/required-portfolio";
import {
  solveTaxAwareRequiredPortfolio,
  type TaxAwareResult,
} from "@/lib/tax-aware-solver";

export type HeadlineSolve = {
  /** Present only when the tax-aware solver is on and produced a result. */
  tax: TaxAwareResult | null;
  /** The solved required pot, from whichever solver is active; null if unsolvable. */
  result: RequiredPortfolioResult | TaxAwareResult | null;
};

/** Solves the headline once so the answer block and the workings share it. */
export function useHeadlineSolve(
  plan: Plan,
  taxAware: boolean,
  enabled = true,
): HeadlineSolve {
  return useMemo(() => {
    if (!enabled) return { tax: null, result: null };
    if (taxAware) {
      const tax = solveTaxAwareRequiredPortfolio(plan);
      return { tax, result: tax };
    }
    return { tax: null, result: solveRequiredPortfolio(plan) };
  }, [plan, taxAware, enabled]);
}
