import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useDualCurrencyHeadlineFlag } from "./useDualCurrencyHeadlineFlag";
import { useHeadlineV2Flag } from "./useHeadlineV2Flag";
import { useHouseholdUiFlag } from "./useHouseholdUiFlag";
import { useScenariosUiFlag } from "./useScenariosUiFlag";
import { useSurvivorCaseFlag } from "./useSurvivorCaseFlag";
import { useTaxAwareSolverFlag } from "./useTaxAwareSolverFlag";
import {
  DUAL_CURRENCY_HEADLINE_FLAG,
  HEADLINE_V2_FLAG,
  HOUSEHOLD_UI_FLAG,
  SCENARIOS_UI_FLAG,
  SURVIVOR_CASE_FLAG,
  TAX_AWARE_SOLVER_FLAG,
} from "@/lib/feature-flags";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});

const defaultOnFlags = [
  [useHeadlineV2Flag, HEADLINE_V2_FLAG],
  [useTaxAwareSolverFlag, TAX_AWARE_SOLVER_FLAG],
  [useHouseholdUiFlag, HOUSEHOLD_UI_FLAG],
  [useSurvivorCaseFlag, SURVIVOR_CASE_FLAG],
  [useDualCurrencyHeadlineFlag, DUAL_CURRENCY_HEADLINE_FLAG],
  [useScenariosUiFlag, SCENARIOS_UI_FLAG],
] as const;

describe.each(defaultOnFlags)("default-on flag hook %o", (useFlag, flag) => {
  it("is on by default", () => {
    expect(renderHook(() => useFlag()).result.current).toBe(true);
  });

  it("turns off from an explicit localStorage 'false'", () => {
    window.localStorage.setItem(flag.storageKey, "false");
    expect(renderHook(() => useFlag()).result.current).toBe(false);
  });

  it("stays on for unrecognised localStorage values", () => {
    window.localStorage.setItem(flag.storageKey, "no");
    expect(renderHook(() => useFlag()).result.current).toBe(true);
  });
});
