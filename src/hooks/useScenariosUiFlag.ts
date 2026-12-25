"use client";

import { useSyncExternalStore } from "react";
import { SCENARIOS_UI_FLAG, resolveFlag } from "@/lib/feature-flags";

const subscribe = () => () => {};

function getSnapshot(): boolean {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(SCENARIOS_UI_FLAG.storageKey);
  } catch {
    // localStorage unavailable (privacy mode); fall back to env only.
  }
  return resolveFlag(process.env.NEXT_PUBLIC_FF_SCENARIOS_UI, stored);
}

/** Off on the server/first hydration pass, then read from env/localStorage. */
export function useScenariosUiFlag(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
