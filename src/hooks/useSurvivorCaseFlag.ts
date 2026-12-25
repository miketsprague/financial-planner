"use client";

import { SURVIVOR_CASE_FLAG } from "@/lib/feature-flags";
import { useDefaultOnFlag } from "./useDefaultOnFlag";

/** On by default; off when localStorage or the env var is explicitly "false". */
export function useSurvivorCaseFlag(): boolean {
  return useDefaultOnFlag(
    SURVIVOR_CASE_FLAG.storageKey,
    process.env.NEXT_PUBLIC_FF_SURVIVOR_CASE,
  );
}
