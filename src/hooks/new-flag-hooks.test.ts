import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useSurvivorCaseFlag } from "./useSurvivorCaseFlag";
import { useDualCurrencyHeadlineFlag } from "./useDualCurrencyHeadlineFlag";
import {
  DUAL_CURRENCY_HEADLINE_FLAG,
  SURVIVOR_CASE_FLAG,
} from "@/lib/feature-flags";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});

describe("survivor and dual-currency flag hooks", () => {
  it("are off by default", () => {
    expect(renderHook(() => useSurvivorCaseFlag()).result.current).toBe(false);
    expect(renderHook(() => useDualCurrencyHeadlineFlag()).result.current).toBe(
      false,
    );
  });

  it("turn on from their own localStorage override only", () => {
    window.localStorage.setItem(SURVIVOR_CASE_FLAG.storageKey, "true");
    expect(renderHook(() => useSurvivorCaseFlag()).result.current).toBe(true);
    expect(renderHook(() => useDualCurrencyHeadlineFlag()).result.current).toBe(
      false,
    );
    window.localStorage.setItem(DUAL_CURRENCY_HEADLINE_FLAG.storageKey, "true");
    expect(renderHook(() => useDualCurrencyHeadlineFlag()).result.current).toBe(
      true,
    );
  });
});
