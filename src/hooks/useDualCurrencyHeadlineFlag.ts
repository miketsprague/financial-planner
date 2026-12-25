"use client";

import { DUAL_CURRENCY_HEADLINE_FLAG } from "@/lib/feature-flags";
import { useDefaultOnFlag } from "./useDefaultOnFlag";

/** On by default; off when localStorage or the env var is explicitly "false". */
export function useDualCurrencyHeadlineFlag(): boolean {
  return useDefaultOnFlag(
    DUAL_CURRENCY_HEADLINE_FLAG.storageKey,
    process.env.NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE,
  );
}
