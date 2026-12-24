import { describe, expect, it } from "vitest";
import {
  calculateWithdrawal,
  isRmdRequired,
  isaAnnualUsTax,
  ukMinimumAccessAge,
  type WithdrawalInput,
} from "./wrapper-tax";

const base: Omit<WithdrawalInput, "wrapper"> = {
  gross: 40_000,
  age: 65,
  residence: "uk",
  usPerson: false,
  usdPerGbp: 1.25,
};

describe("calculateWithdrawal", () => {
  it("ISA withdrawal is tax-free for a UK-only person", () => {
    const r = calculateWithdrawal({ ...base, wrapper: "isa" });
    expect(r.totalTax).toBe(0);
    expect(r.net).toBe(40_000);
    expect(r.warnings).toEqual([]);
  });

  it("ISA flags US annual taxation and PFIC for a US person", () => {
    const r = calculateWithdrawal({ ...base, wrapper: "isa", usPerson: true });
    expect(r.totalTax).toBe(0);
    expect(r.warnings).toEqual(["isa-us-taxable-annually", "isa-pfic"]);
  });

  it("SIPP takes 25% tax-free and taxes the rest as UK income", () => {
    const r = calculateWithdrawal({ ...base, wrapper: "sipp" });
    // 30,000 taxable: (30,000 - 12,570) * 20% = 3,486
    expect(r.taxFreeLumpSum).toBe(10_000);
    expect(r.ukTax).toBe(3_486);
    expect(r.net).toBe(36_514);
  });

  it("SIPP lump sum is capped by remaining Lump Sum Allowance", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "sipp",
      gross: 400_000,
      lumpSumAllowanceUsed: 200_000,
    });
    expect(r.taxFreeLumpSum).toBe(68_275);
  });

  it("SIPP flags access age and unverified age rule, rising to 57 from 2028", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "sipp",
      age: 56,
      onDate: "2028-04-06",
    });
    expect(r.warnings).toContain("below-uk-pension-access-age");
    expect(r.warnings).toContain("uk-access-age-unverified");
    expect(ukMinimumAccessAge("2028-04-05")).toBe(55);
    expect(ukMinimumAccessAge("2028-04-06")).toBe(57);
    expect(
      calculateWithdrawal({ ...base, wrapper: "sipp", age: 56 }).warnings,
    ).not.toContain("below-uk-pension-access-age");
  });

  it("SIPP for a US person flags the inferred lump-sum exemption and credits UK tax", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "sipp",
      usPerson: true,
    });
    expect(r.warnings).toContain("sipp-lump-sum-us-exemption-inferred");
    expect(r.usResidualTax).toBe(0);
  });

  it("401k for a UK-resident US person charges residual US tax over UK credit", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "401k",
      gross: 200_000,
      usPerson: true,
      usFilingStatus: "single",
    });
    expect(r.ukTax).toBeGreaterThan(0);
    expect(r.usResidualTax).toBeGreaterThanOrEqual(0);
    expect(r.totalTax).toBeCloseTo(r.ukTax + r.usResidualTax, 2);
  });

  it("401k for a US resident owes US tax only and flags RMD from 73", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "ira",
      residence: "us",
      usPerson: true,
      gross: 40_000,
      age: 73,
    });
    // $50,000 - $16,100 = $33,900: 1,240 + 12% * 21,500 = 3,820 USD => 3,056 GBP
    expect(r.ukTax).toBe(0);
    expect(r.totalTax).toBe(3_056);
    expect(r.warnings).toContain("rmd-required");
    expect(isRmdRequired(72)).toBe(false);
  });

  it("Roth qualified distribution is tax-free; non-qualified is taxed with a warning", () => {
    const q = calculateWithdrawal({
      ...base,
      wrapper: "roth",
      residence: "us",
      usPerson: true,
    });
    expect(q.totalTax).toBe(0);
    const nq = calculateWithdrawal({
      ...base,
      wrapper: "roth",
      residence: "us",
      usPerson: true,
      rothQualified: false,
    });
    expect(nq.totalTax).toBeGreaterThan(0);
    expect(nq.warnings).toContain("roth-not-qualified-taxed-as-ordinary");
  });

  it("GIA applies UK CGT on gains above the exempt amount", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "gia",
      gross: 20_000,
      gainFraction: 0.5,
    });
    // gain 10,000 - 3,000 = 7,000 within basic band at 18%
    expect(r.ukTax).toBe(1_260);
  });

  it("GIA uses the higher CGT rate beyond the basic-rate band", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "gia",
      gross: 20_000,
      gainFraction: 0.5,
      otherOrdinaryIncome: 80_000,
    });
    expect(r.ukTax).toBe(1_680);
  });

  it("GIA for a US resident uses US LTCG rates (0% under threshold)", () => {
    const r = calculateWithdrawal({
      ...base,
      wrapper: "gia",
      residence: "us",
      usPerson: true,
      gross: 10_000,
      gainFraction: 1,
    });
    expect(r.totalTax).toBe(0);
  });

  it("treats no gainFraction as zero gain", () => {
    expect(calculateWithdrawal({ ...base, wrapper: "gia" }).totalTax).toBe(0);
  });
});

describe("isaAnnualUsTax", () => {
  it("is 0 when there is no ISA income", () => {
    expect(
      isaAnnualUsTax({
        interestGbp: 0,
        gainsGbp: 0,
        otherOrdinaryIncomeGbp: 0,
        usdPerGbp: 1.25,
      }),
    ).toBe(0);
  });

  it("taxes ISA interest at US ordinary rates", () => {
    // $50,000 interest - $16,100 deduction = 33,900 => $3,820 => £3,056
    expect(
      isaAnnualUsTax({
        interestGbp: 40_000,
        gainsGbp: 0,
        otherOrdinaryIncomeGbp: 0,
        usdPerGbp: 1.25,
      }),
    ).toBe(3_056);
  });

  it("adds LTCG-rate tax on gains", () => {
    expect(
      isaAnnualUsTax({
        interestGbp: 0,
        gainsGbp: 100_000,
        otherOrdinaryIncomeGbp: 0,
        usdPerGbp: 1,
        usFilingStatus: "single",
      }),
    ).toBeGreaterThan(0);
  });
});
