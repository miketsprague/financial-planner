"use client";

import { useSyncExternalStore } from "react";
import { DUAL_CURRENCY_HEADLINE_FLAG, resolveFlag } from "@/lib/feature-flags";

const subscribe = () => () => {};

function getSnapshot(): boolean {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(
      DUAL_CURRENCY_HEADLINE_FLAG.storageKey,
    );
  } catch {
    // localStorage unavailable (privacy mode); fall back to env only.
  }
  return resolveFlag(process.env.NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE, stored);
}

/** Off on the server/first hydration pass, then read from env/localStorage. */
export function useDualCurrencyHeadlineFlag(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
