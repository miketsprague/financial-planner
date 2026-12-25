"use client";

import { useSyncExternalStore } from "react";
import { SURVIVOR_CASE_FLAG, resolveFlag } from "@/lib/feature-flags";

const subscribe = () => () => {};

function getSnapshot(): boolean {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(SURVIVOR_CASE_FLAG.storageKey);
  } catch {
    // localStorage unavailable (privacy mode); fall back to env only.
  }
  return resolveFlag(process.env.NEXT_PUBLIC_FF_SURVIVOR_CASE, stored);
}

/** Off on the server/first hydration pass, then read from env/localStorage. */
export function useSurvivorCaseFlag(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
