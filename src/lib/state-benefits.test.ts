import { describe, it, expect } from "vitest";
import {
  class3AnnualCost,
  computeStatePensionAnnual,
  estimateSocialSecurity,
  taxStateBenefits,
  tripleLockRate,
  upratedStatePension,
} from "./state-benefits";

describe("computeStatePensionAnnual", () => {
  it("pays the full £241.30/week at 35 years", () => {
    const r = computeStatePensionAnnual(35);
    expect(r.weekly).toBeCloseTo(241.3);
    expect(r.annual).toBeCloseTo(12_547.6);
  });
  it("caps above 35 years", () => {
    expect(computeStatePensionAnnual(50).proportion).toBe(1);
  });
  it("pays nothing below 10 years", () => {
    expect(computeStatePensionAnnual(9).annual).toBe(0);
  });
  it("is pro rata from 10 years", () => {
    expect(computeStatePensionAnnual(10).proportion).toBeCloseTo(10 / 35);
  });
  it("treats invalid years as 0", () => {
    expect(computeStatePensionAnnual(NaN).annual).toBe(0);
    expect(computeStatePensionAnnual(-3).annual).toBe(0);
  });
});

describe("uprating", () => {
  it("applies the triple lock floor and highest limb", () => {
    expect(tripleLockRate(0.01, 0.015)).toBe(0.025);
    expect(tripleLockRate(0.01, 0.05)).toBe(0.05);
    expect(tripleLockRate(0.04, 0.03)).toBe(0.04);
  });
  it("compounds and applies a user deferral uplift", () => {
    expect(upratedStatePension(10_000, 2, 0.1)).toBeCloseTo(12_100);
    expect(upratedStatePension(10_000, 0, 0.1, 0.058)).toBeCloseTo(10_580);
  });
  it("prices Class 3 at £18.40/week", () => {
    expect(class3AnnualCost()).toBeCloseTo(956.8);
  });
});

describe("estimateSocialSecurity", () => {
  it("annualises the supplied monthly benefit", () => {
    expect(estimateSocialSecurity(2_000, 67)).toEqual({
      claimAge: 67,
      annual: 24_000,
    });
  });
  it("rejects claim ages outside 62-70", () => {
    expect(() => estimateSocialSecurity(1, 61)).toThrow(RangeError);
    expect(() => estimateSocialSecurity(1, 71)).toThrow(RangeError);
    expect(() => estimateSocialSecurity(1, 65.5)).toThrow(RangeError);
  });
});

describe("taxStateBenefits", () => {
  it("charges no UK tax on a State Pension within the personal allowance", () => {
    const r = taxStateBenefits({ ukStatePension: 12_000, socialSecurity: 0 });
    expect(r.ukTax).toBe(0);
    expect(r.usTaxAfterCredit).toBe(0);
  });
  it("credits UK tax against US tax on the State Pension and flags assumptions", () => {
    const r = taxStateBenefits({
      ukStatePension: 12_547.6,
      socialSecurity: 0,
      otherIncome: 40_000,
    });
    expect(r.ukTax).toBeGreaterThan(0);
    expect(r.foreignTaxCredit).toBeGreaterThan(0);
    expect(r.usTaxAfterCredit).toBeCloseTo(
      r.usTaxBeforeCredit - r.foreignTaxCredit,
    );
    expect(r.assumptions.some((a) => a.includes("open question"))).toBe(true);
  });
  it("taxes Social Security in the UK only", () => {
    const withSs = taxStateBenefits({
      ukStatePension: 0,
      socialSecurity: 30_000,
    });
    expect(withSs.ukTax).toBeGreaterThan(0);
    expect(withSs.usTaxBeforeCredit).toBe(0);
  });
  it("throws for an unconfigured tax year", () => {
    expect(() =>
      taxStateBenefits({
        ukStatePension: 1,
        socialSecurity: 0,
        ukTaxYear: "1999/00",
      }),
    ).toThrow();
  });
});
