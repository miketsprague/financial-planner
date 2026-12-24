import { describe, expect, it } from "vitest";
import {
  calculateUkIncomeTax,
  employeeNi,
  personalAllowanceFor,
} from "./income-tax";
import { UK_TAX_2026_27 } from "./tax-config";

const tax = (n: number) => calculateUkIncomeTax({ nonSavings: n });

describe("UK income tax (2026/27)", () => {
  it("is zero at or below the personal allowance", () => {
    expect(tax(12_570).incomeTax).toBe(0);
    expect(tax(0).totalTax).toBe(0);
  });
  it("taxes basic rate at 20%", () => {
    expect(tax(50_270).incomeTax).toBeCloseTo(7_540, 2);
  });
  it("applies higher rate above the basic band", () => {
    expect(tax(60_000).incomeTax).toBeCloseTo(7_540 + 9_730 * 0.4, 2);
  });
  it("tapers the personal allowance and gives 60% marginal rate £100k–£125,140", () => {
    expect(personalAllowanceFor(110_000, UK_TAX_2026_27)).toBe(7_570);
    expect(tax(110_000).marginalRate).toBeCloseTo(0.6, 6);
    expect(tax(100_000).incomeTax).toBeCloseTo(27_432, 2);
    expect(tax(125_140).personalAllowance).toBe(0);
    expect(tax(125_140).incomeTax).toBeCloseTo(
      7_540 + (125_140 - 37_700) * 0.4,
      2,
    );
  });
  it("uses 45% above £125,140", () => {
    expect(tax(130_000).marginalRate).toBeCloseTo(0.45, 6);
    expect(tax(130_000).incomeTax).toBeCloseTo(
      15_080 + 87_440 * 0.4 + 4_860 * 0.45 - 7_540,
      2,
    );
  });
  it("stacks savings and dividends after earnings with allowances", () => {
    const r = calculateUkIncomeTax({
      nonSavings: 12_570,
      savings: 5_000,
      dividends: 1_000,
    });
    expect(r.savingsTax).toBe(0);
    expect(r.dividendTax).toBeCloseTo(500 * 0.1075, 6);
  });
  it("applies reduced savings allowance for higher-rate taxpayers", () => {
    const r = calculateUkIncomeTax({ nonSavings: 60_000, savings: 1_000 });
    expect(r.savingsTax).toBeCloseTo(500 * 0.4, 6);
  });
  it("gives no savings allowance to additional-rate taxpayers", () => {
    const r = calculateUkIncomeTax({ nonSavings: 150_000, savings: 1_000 });
    expect(r.savingsTax).toBeCloseTo(450, 6);
  });
  it("taxes dividends at higher rate when stacked above the basic band", () => {
    const r = calculateUkIncomeTax({ nonSavings: 50_270, dividends: 10_500 });
    expect(r.dividendTax).toBeCloseTo(10_000 * 0.3575, 6);
  });
  it("charges employee NI from config: 8% to £967/wk, 2% above", () => {
    expect(tax(12_584).employeeNi).toBe(0);
    expect(tax(30_000).employeeNi).toBeCloseTo((30_000 - 242 * 52) * 0.08, 6);
    expect(tax(100_000).employeeNi).toBeCloseTo(
      (967 - 242) * 52 * 0.08 + (100_000 - 967 * 52) * 0.02,
      6,
    );
  });
  it("includes NI in total tax and allows an override", () => {
    const r = tax(30_000);
    expect(r.totalTax).toBeCloseTo(r.incomeTax + r.employeeNi, 6);
    const ni = {
      weeklyPrimaryThreshold: 100,
      weeklyUpperEarningsLimit: 500,
      mainRate: 0.1,
      upperRate: 0.02,
    };
    expect(employeeNi(30_000, ni)).toBeCloseTo(2_160, 6);
    expect(
      calculateUkIncomeTax({ nonSavings: 30_000 }, { ni }).employeeNi,
    ).toBeCloseTo(2_160, 6);
  });
  it("throws for an unknown tax year", () => {
    expect(() =>
      calculateUkIncomeTax({ nonSavings: 1 }, { taxYear: "1999/00" }),
    ).toThrow();
  });
});
