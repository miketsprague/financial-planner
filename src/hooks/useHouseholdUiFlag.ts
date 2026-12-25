"use client";

import { HOUSEHOLD_UI_FLAG } from "@/lib/feature-flags";
import { useDefaultOnFlag } from "./useDefaultOnFlag";

/** On by default; off when localStorage or the env var is explicitly "false". */
export function useHouseholdUiFlag(): boolean {
  return useDefaultOnFlag(
    HOUSEHOLD_UI_FLAG.storageKey,
    process.env.NEXT_PUBLIC_FF_HOUSEHOLD_UI,
  );
}
