"use client";

import { HEADLINE_V2_FLAG } from "@/lib/feature-flags";
import { useDefaultOnFlag } from "./useDefaultOnFlag";

/** On by default; off when localStorage or the env var is explicitly "false". */
export function useHeadlineV2Flag(): boolean {
  return useDefaultOnFlag(
    HEADLINE_V2_FLAG.storageKey,
    process.env.NEXT_PUBLIC_FF_HEADLINE_V2,
  );
}
