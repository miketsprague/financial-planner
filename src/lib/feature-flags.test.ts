import { describe, it, expect } from "vitest";
import {
  isCorrelatedMonteCarloEnabled,
  isForeignTaxCreditEnabled,
  isIncomeGrowthEnabled,
  isStateBenefitsEnabled,
  isWithdrawalOrderEnabled,
  isWrapperTaxEnabled,
} from "./feature-flags";

describe.each([
  ["isWrapperTaxEnabled", isWrapperTaxEnabled],
  ["isForeignTaxCreditEnabled", isForeignTaxCreditEnabled],
  ["isStateBenefitsEnabled", isStateBenefitsEnabled],
  ["isIncomeGrowthEnabled", isIncomeGrowthEnabled],
  ["isWithdrawalOrderEnabled", isWithdrawalOrderEnabled],
  ["isCorrelatedMonteCarloEnabled", isCorrelatedMonteCarloEnabled],
])("%s", (_name, isEnabled) => {
  it("is off by default and for anything but 'true'", () => {
    expect(isEnabled(undefined)).toBe(false);
    expect(isEnabled("")).toBe(false);
    expect(isEnabled("1")).toBe(false);
  });

  it("is on only for 'true'", () => {
    expect(isEnabled("true")).toBe(true);
  });
});
