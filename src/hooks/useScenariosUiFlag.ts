"use client";

import { SCENARIOS_UI_FLAG } from "@/lib/feature-flags";
import { useDefaultOnFlag } from "./useDefaultOnFlag";

/** On by default; off when localStorage or the env var is explicitly "false". */
export function useScenariosUiFlag(): boolean {
  return useDefaultOnFlag(
    SCENARIOS_UI_FLAG.storageKey,
    process.env.NEXT_PUBLIC_FF_SCENARIOS_UI,
  );
}
