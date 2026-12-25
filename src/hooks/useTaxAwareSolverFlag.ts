"use client";

import { TAX_AWARE_SOLVER_FLAG } from "@/lib/feature-flags";
import { useDefaultOnFlag } from "./useDefaultOnFlag";

/** On by default; off when localStorage or the env var is explicitly "false". */
export function useTaxAwareSolverFlag(): boolean {
  return useDefaultOnFlag(
    TAX_AWARE_SOLVER_FLAG.storageKey,
    process.env.NEXT_PUBLIC_FF_TAX_AWARE_SOLVER,
  );
}
