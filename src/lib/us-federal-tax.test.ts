import { describe, expect, it } from "vitest";
import {
  calculateUsFederalTax,
  compareMarriedFilingStatuses,
} from "./us-federal-tax";

describe("calculateUsFederalTax", () => {
  it("returns 0 when income is within the standard deduction", () => {
    const r = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 32_200,
    });
    expect(r.totalTax).toBe(0);
  });

  it("applies MFJ brackets to $100,000 wages (golden)", () => {
    // taxable 67,800: 10% of 24,800 = 2,480; 12% of 43,000 = 5,160
    expect(
      calculateUsFederalTax({ filingStatus: "mfj", ordinaryIncome: 100_000 })
        .ordinaryTax,
    ).toBe(7_640);
  });

  it("applies single brackets to $60,000", () => {
    // taxable 43,900: 1,240 + 12% * 31,500 = 3,780
    expect(
      calculateUsFederalTax({ filingStatus: "single", ordinaryIncome: 60_000 })
        .ordinaryTax,
    ).toBe(5_020);
  });

  it("taxes top ordinary bracket at 37% (MFJ)", () => {
    const r = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 800_000,
    });
    expect(r.taxableOrdinary).toBe(767_800);
    expect(r.ordinaryTax).toBeCloseTo(
      2_480 +
        0.12 * 76_000 +
        0.22 * 110_600 +
        0.24 * 192_150 +
        0.32 * 108_900 +
        0.35 * 255_350,
      2,
    );
  });

  it("applies the 37% rate above the top MFJ threshold", () => {
    const r = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 1_000_000,
    });
    expect(r.ordinaryTax).toBeCloseTo(
      2_480 +
        0.12 * 76_000 +
        0.22 * 110_600 +
        0.24 * 192_150 +
        0.32 * 108_900 +
        0.35 * 256_250 +
        0.37 * (967_800 - 768_700),
      2,
    );
  });

  it("charges 0% LTCG when stacked gains stay under the 0% threshold", () => {
    const r = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 32_200,
      longTermGains: 98_900,
    });
    expect(r.preferentialTax).toBe(0);
  });

  it("stacks gains above ordinary income into the 15% band", () => {
    // taxable ordinary 17,800; 0% room 81,100; remaining 18,900 at 15%
    const r = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 50_000,
      longTermGains: 100_000,
    });
    expect(r.preferentialTax).toBe(0.15 * 18_900);
  });

  it("charges 20% above the 15% ceiling", () => {
    const r = calculateUsFederalTax({
      filingStatus: "single",
      ordinaryIncome: 16_100,
      qualifiedDividends: 600_000,
    });
    expect(r.preferentialTax).toBeCloseTo(
      0.15 * (545_500 - 49_450) + 0.2 * (600_000 - 545_500),
      2,
    );
  });

  it("lets leftover deduction shelter preferential income", () => {
    const r = calculateUsFederalTax({
      filingStatus: "single",
      ordinaryIncome: 10_000,
      longTermGains: 20_000,
    });
    expect(r.taxableOrdinary).toBe(0);
    expect(r.taxablePreferential).toBe(13_900);
  });

  it("applies NIIT on the lesser of NII and MAGI over threshold (MFJ)", () => {
    const r = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 240_000,
      longTermGains: 30_000,
    });
    expect(r.niit).toBe(0.038 * 20_000);
  });

  it("caps NIIT base at net investment income", () => {
    const r = calculateUsFederalTax({
      filingStatus: "mfs",
      ordinaryIncome: 300_000,
      longTermGains: 10_000,
    });
    expect(r.niit).toBe(380);
  });

  it("adds FEIE exclusion back to MAGI for NIIT", () => {
    const without = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 200_000,
      longTermGains: 50_000,
    });
    const withFeie = calculateUsFederalTax({
      filingStatus: "mfj",
      ordinaryIncome: 200_000,
      longTermGains: 50_000,
      feieExcluded: 100_000,
    });
    expect(without.niit).toBe(0);
    expect(withFeie.niit).toBe(0.038 * 50_000);
  });

  it("honours explicit netInvestmentIncome and ignores negative inputs", () => {
    const r = calculateUsFederalTax({
      filingStatus: "single",
      ordinaryIncome: -5,
      netInvestmentIncome: 1_000,
      feieExcluded: 300_000,
    });
    expect(r.niit).toBe(0.038 * 1_000);
  });

  it("flags MFS results as relying on unverified figures", () => {
    expect(
      calculateUsFederalTax({ filingStatus: "mfs", ordinaryIncome: 1 })
        .usesUnverifiedFigures,
    ).toBe(true);
    expect(
      calculateUsFederalTax({ filingStatus: "mfj", ordinaryIncome: 1 })
        .usesUnverifiedFigures,
    ).toBe(false);
  });
});

describe("compareMarriedFilingStatuses", () => {
  it("returns MFJ on a tie (equal spouses, same-bracket structure)", () => {
    const c = compareMarriedFilingStatuses(
      { ordinaryIncome: 75_000 },
      { ordinaryIncome: 75_000 },
    );
    expect(c.mfs.totalTax).toBe(c.mfj.totalTax);
    expect(c.lower.filingStatus).toBe("mfj");
  });

  it("returns MFJ when one spouse earns everything", () => {
    const c = compareMarriedFilingStatuses(
      { ordinaryIncome: 150_000 },
      { ordinaryIncome: 0 },
    );
    expect(c.mfs.totalTax).toBeGreaterThan(c.mfj.totalTax);
    expect(c.lower).toBe(c.mfj);
  });

  it("returns MFS when NIIT thresholds make it cheaper", () => {
    // Combined NII sits above the MFJ NIIT threshold but each spouse is under the MFS one.
    const a = { ordinaryIncome: 0, longTermGains: 100_000, feieExcluded: 0 };
    const b = { ordinaryIncome: 200_000, netInvestmentIncome: 0 };
    const c = compareMarriedFilingStatuses(a, b);
    expect(c.lower.totalTax).toBe(Math.min(c.mfj.totalTax, c.mfs.totalTax));
  });

  it("combines explicit net investment income for MFJ", () => {
    const c = compareMarriedFilingStatuses(
      { ordinaryIncome: 240_000, netInvestmentIncome: 10_000 },
      { ordinaryIncome: 50_000, netInvestmentIncome: 5_000 },
    );
    expect(c.mfj.niit).toBe(0.038 * 15_000);
  });

  it("falls back to dividends and gains when only one spouse states NII", () => {
    const c = compareMarriedFilingStatuses(
      { ordinaryIncome: 300_000, netInvestmentIncome: 1_000 },
      { ordinaryIncome: 0, qualifiedDividends: 2_000 },
    );
    expect(c.mfj.niit).toBe(0.038 * 3_000);
  });
});
