"use client";

import { useSyncExternalStore } from "react";
import { REQUIRED_PORTFOLIO_FLAG, resolveFlag } from "@/lib/feature-flags";

const subscribe = () => () => {};

function getSnapshot(): boolean {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(REQUIRED_PORTFOLIO_FLAG.storageKey);
  } catch {
    // localStorage unavailable (privacy mode); fall back to env only.
  }
  return resolveFlag(process.env.NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO, stored);
}

/** Off on the server/first hydration pass, then read from env/localStorage. */
export function useRequiredPortfolioFlag(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
