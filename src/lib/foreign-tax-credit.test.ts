import { describe, expect, it } from "vitest";
import {
  calculateForeignTaxCredit,
  FTC_ASSUMPTIONS,
} from "./foreign-tax-credit";
import { isForeignTaxCreditEnabled } from "./feature-flags";

const base = {
  taxYear: 2026,
  us: { filingStatus: "single" as const, ordinaryIncome: 100_000 },
};

describe("calculateForeignTaxCredit", () => {
  it("fully credits UK tax when below the limitation", () => {
    const r = calculateForeignTaxCredit({
      ...base,
      baskets: {
        general: { foreignOrdinaryIncome: 100_000, foreignTaxPaid: 10_000 },
      },
    });
    expect(r.baskets.general.credit).toBe(10_000);
    expect(r.incomeTaxAfterCredit).toBeCloseTo(r.usTax.ordinaryTax - 10_000, 2);
    expect(r.baskets.general.excessCarryforward).toEqual([]);
  });

  it("caps the credit at the limitation and carries excess forward", () => {
    const r = calculateForeignTaxCredit({
      ...base,
      baskets: {
        general: { foreignOrdinaryIncome: 100_000, foreignTaxPaid: 40_000 },
      },
    });
    expect(r.baskets.general.credit).toBe(r.usTax.ordinaryTax);
    expect(r.incomeTaxAfterCredit).toBe(0);
    expect(r.baskets.general.excessCarryforward).toEqual([
      { taxYear: 2026, amount: 40_000 - r.usTax.ordinaryTax },
    ]);
  });

  it("does not allow cross-basket credit", () => {
    const r = calculateForeignTaxCredit({
      ...base,
      baskets: {
        general: { foreignOrdinaryIncome: 0, foreignTaxPaid: 5_000 },
        passive: { foreignOrdinaryIncome: 50_000, foreignTaxPaid: 0 },
      },
    });
    expect(r.baskets.general.credit).toBe(0);
    expect(r.totalCredit).toBe(0);
  });

  it("scales qualified dividends by 15/37 in the limitation", () => {
    const r = calculateForeignTaxCredit({
      taxYear: 2026,
      us: {
        filingStatus: "single",
        ordinaryIncome: 50_000,
        qualifiedDividends: 50_000,
      },
      baskets: {
        passive: { foreignQualifiedDividends: 50_000, foreignTaxPaid: 99_999 },
      },
    });
    const income = r.usTax.ordinaryTax + r.usTax.preferentialTax;
    const taxable = r.usTax.taxableOrdinary + r.usTax.taxablePreferential;
    expect(r.baskets.passive.limitation).toBeCloseTo(
      income * ((50_000 * 0.15) / 0.37 / taxable),
      1,
    );
  });

  it("uses 20/37 scaling when requested", () => {
    const a = calculateForeignTaxCredit({
      taxYear: 2026,
      us: { filingStatus: "single", ordinaryIncome: 0, longTermGains: 600_000 },
      baskets: {
        passive: { foreignLongTermGains: 600_000, foreignTaxPaid: 1e6 },
      },
      preferentialRate: 0.2,
    });
    expect(a.baskets.passive.limitation).toBeGreaterThan(0);
  });

  it("applies oldest carryforwards first and expires those beyond 10 years", () => {
    const r = calculateForeignTaxCredit({
      ...base,
      baskets: {
        general: {
          foreignOrdinaryIncome: 100_000,
          foreignTaxPaid: 0,
          carryforwards: [
            { taxYear: 2010, amount: 1_000 },
            { taxYear: 2024, amount: 2_000 },
            { taxYear: 2020, amount: 0 },
          ],
        },
      },
    });
    expect(r.baskets.general.expiredCarryforward).toBe(1_000);
    expect(r.baskets.general.credit).toBe(2_000);
  });

  it("partly uses a carryforward when the limit runs out", () => {
    const r = calculateForeignTaxCredit({
      ...base,
      baskets: {
        general: {
          foreignOrdinaryIncome: 100_000,
          carryforwards: [{ taxYear: 2024, amount: 1e6 }],
        },
      },
    });
    expect(r.baskets.general.excessCarryforward[0].amount).toBeCloseTo(
      1e6 - r.usTax.ordinaryTax,
      2,
    );
  });

  it("leaves NIIT as residual US tax and flags unverified figures", () => {
    const r = calculateForeignTaxCredit({
      taxYear: 2026,
      us: {
        filingStatus: "single",
        ordinaryIncome: 300_000,
        qualifiedDividends: 50_000,
      },
      baskets: {
        general: { foreignOrdinaryIncome: 300_000, foreignTaxPaid: 1e6 },
      },
    });
    expect(r.niit).toBeGreaterThan(0);
    expect(r.residualUsTax).toBeGreaterThanOrEqual(r.niit);
    expect(r.usesUnverifiedFigures).toBe(true);
  });

  it("returns zero limitation with no taxable income", () => {
    const r = calculateForeignTaxCredit({
      taxYear: 2026,
      us: { filingStatus: "single", ordinaryIncome: 0 },
      baskets: {},
    });
    expect(r.totalCredit).toBe(0);
    expect(r.residualUsTax).toBe(0);
  });

  it("lists documented assumptions", () => {
    expect(FTC_ASSUMPTIONS.length).toBeGreaterThan(5);
  });
});

describe("isForeignTaxCreditEnabled", () => {
  it("is off unless exactly 'true'", () => {
    expect(isForeignTaxCreditEnabled(undefined)).toBe(false);
    expect(isForeignTaxCreditEnabled("1")).toBe(false);
    expect(isForeignTaxCreditEnabled("true")).toBe(true);
  });
});
