"use client";

import { useSyncExternalStore } from "react";
import { resolveDefaultOnFlag } from "@/lib/feature-flags";

const subscribe = () => () => {};

/**
 * Reads a default-on flag: on unless localStorage (or, failing that, the env value) is "false".
 * `envValue` must be a literal `process.env.NEXT_PUBLIC_*` read at the call site so it is inlined.
 */
export function useDefaultOnFlag(
  storageKey: string,
  envValue: string | undefined,
): boolean {
  return useSyncExternalStore(
    subscribe,
    () => {
      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(storageKey);
      } catch {
        // localStorage unavailable (privacy mode); fall back to env only.
      }
      return resolveDefaultOnFlag(envValue, stored);
    },
    () => resolveDefaultOnFlag(envValue, null),
  );
}
