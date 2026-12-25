import { describe, it, expect } from "vitest";
import {
  DUAL_CURRENCY_HEADLINE_FLAG,
  HOUSEHOLD_UI_FLAG,
  SURVIVOR_CASE_FLAG,
  SCENARIOS_UI_FLAG,
  resolveFlag,
  isCorrelatedMonteCarloEnabled,
  isHeadlineV2Enabled,
  isTaxAwareSolverEnabled,
  isHouseholdEnabled,
  isIncomeGrowthEnabled,
  isRetirementSensitivityEnabled,
  isScenariosEnabled,
  isStateBenefitsEnabled,
  isWithdrawalOrderEnabled,
  isWrapperTaxEnabled,
} from "./feature-flags";

describe("isHouseholdEnabled", () => {
  it("is off by default", () => {
    expect(isHouseholdEnabled(undefined)).toBe(false);
    expect(isHouseholdEnabled("")).toBe(false);
  });
  it("is on only for 'true'", () => {
    expect(isHouseholdEnabled("true")).toBe(true);
  });
});

describe("isWrapperTaxEnabled", () => {
  it("is off by default and on only for 'true'", () => {
    expect(isWrapperTaxEnabled(undefined)).toBe(false);
    expect(isWrapperTaxEnabled("1")).toBe(false);
    expect(isWrapperTaxEnabled("true")).toBe(true);
  });
});

describe("isStateBenefitsEnabled", () => {
  it("is off unless explicitly 'true'", () => {
    expect(isStateBenefitsEnabled(undefined)).toBe(false);
    expect(isStateBenefitsEnabled("1")).toBe(false);
    expect(isStateBenefitsEnabled("true")).toBe(true);
  });
});

describe("isIncomeGrowthEnabled", () => {
  it("is off unless explicitly 'true'", () => {
    expect(isIncomeGrowthEnabled(undefined)).toBe(false);
    expect(isIncomeGrowthEnabled("1")).toBe(false);
    expect(isIncomeGrowthEnabled("true")).toBe(true);
  });
});

describe("isScenariosEnabled", () => {
  it("is off unless explicitly 'true'", () => {
    expect(isScenariosEnabled(undefined)).toBe(false);
    expect(isScenariosEnabled("1")).toBe(false);
    expect(isScenariosEnabled("true")).toBe(true);
  });
});

describe("isWithdrawalOrderEnabled", () => {
  it("is off unless explicitly 'true'", () => {
    expect(isWithdrawalOrderEnabled(undefined)).toBe(false);
    expect(isWithdrawalOrderEnabled("1")).toBe(false);
    expect(isWithdrawalOrderEnabled("true")).toBe(true);
  });
});

describe("isRetirementSensitivityEnabled", () => {
  it("is off unless explicitly 'true'", () => {
    expect(isRetirementSensitivityEnabled(undefined)).toBe(false);
    expect(isRetirementSensitivityEnabled("1")).toBe(false);
    expect(isRetirementSensitivityEnabled("true")).toBe(true);
  });
});

describe("isCorrelatedMonteCarloEnabled", () => {
  it("is off by default and on only for 'true'", () => {
    expect(isCorrelatedMonteCarloEnabled(undefined)).toBe(false);
    expect(isCorrelatedMonteCarloEnabled("1")).toBe(false);
    expect(isCorrelatedMonteCarloEnabled("true")).toBe(true);
  });
});

describe("isHeadlineV2Enabled", () => {
  it("is off by default and on only for 'true'", () => {
    expect(isHeadlineV2Enabled(undefined)).toBe(false);
    expect(isHeadlineV2Enabled("1")).toBe(false);
    expect(isHeadlineV2Enabled("true")).toBe(true);
  });
});

describe("isTaxAwareSolverEnabled", () => {
  it("is off by default and on only for 'true'", () => {
    expect(isTaxAwareSolverEnabled(undefined)).toBe(false);
    expect(isTaxAwareSolverEnabled("1")).toBe(false);
    expect(isTaxAwareSolverEnabled("true")).toBe(true);
  });
});

describe("HOUSEHOLD_UI_FLAG", () => {
  it("uses its own env var and storage key, resolved like other flags", () => {
    expect(HOUSEHOLD_UI_FLAG.env).toBe("NEXT_PUBLIC_FF_HOUSEHOLD_UI");
    expect(resolveFlag(undefined, null)).toBe(false);
    expect(resolveFlag(undefined, "true")).toBe(true);
  });
});

describe("SURVIVOR_CASE_FLAG and DUAL_CURRENCY_HEADLINE_FLAG", () => {
  it("have their own env vars and localStorage keys", () => {
    expect(SURVIVOR_CASE_FLAG).toEqual({
      env: "NEXT_PUBLIC_FF_SURVIVOR_CASE",
      storageKey: "fp.flags.survivorCase",
    });
    expect(DUAL_CURRENCY_HEADLINE_FLAG).toEqual({
      env: "NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE",
      storageKey: "fp.flags.dualCurrencyHeadline",
    });
  });

  it("are off by default and enabled by env or localStorage 'true' only", () => {
    expect(resolveFlag(undefined, null)).toBe(false);
    expect(resolveFlag("1", "yes")).toBe(false);
    expect(resolveFlag(undefined, "true")).toBe(true);
    expect(resolveFlag("true", null)).toBe(true);
  });
});

describe("SCENARIOS_UI_FLAG", () => {
  it("has its own env var and storage key, distinct from the engine flag", () => {
    expect(SCENARIOS_UI_FLAG.env).toBe("NEXT_PUBLIC_FF_SCENARIOS_UI");
    expect(SCENARIOS_UI_FLAG.storageKey).toBe("fp.flags.scenariosUi");
    expect(resolveFlag(undefined, "true")).toBe(true);
  });
});
