import { describe, expect, it } from "vitest";
import {
  bracketFillCeiling,
  compareWithdrawalStrategies,
  type WithdrawalOrderInput,
} from "./withdrawal-order";

const base: WithdrawalOrderInput = {
  balances: { gia: 100_000, isa: 100_000, sipp: 300_000, roth: 50_000 },
  targetNet: 30_000,
  age: 65,
  residence: "uk",
  usPerson: false,
  usdPerGbp: 1.25,
  gainFraction: 0.3,
};

const get = (r: ReturnType<typeof compareWithdrawalStrategies>, s: string) => {
  const o = r.outcomes.find((x) => x.strategy === s);
  if (!o) throw new Error("missing");
  return o;
};

describe("compareWithdrawalStrategies", () => {
  it("funds the after-tax target under every strategy when balances suffice", () => {
    const r = compareWithdrawalStrategies(base);
    expect(r.outcomes).toHaveLength(4);
    for (const o of r.outcomes) {
      expect(o.net).toBeCloseTo(30_000, 1);
      expect(o.shortfall).toBe(0);
    }
  });

  it("taxable-first draws GIA before ISA before SIPP", () => {
    const o = get(compareWithdrawalStrategies(base), "taxable-first");
    expect(o.draws.gia).toBe(100_000 > o.gross ? o.gross : 100_000);
    expect(o.draws.sipp).toBeUndefined();
  });

  it("proportional draws every wrapper pro rata", () => {
    const o = get(compareWithdrawalStrategies(base), "proportional");
    expect(o.draws.sipp! / o.draws.gia!).toBeCloseTo(3, 2);
  });

  it("bracket filling fills the UK basic-rate band from the SIPP before the GIA", () => {
    const o = get(
      compareWithdrawalStrategies({ ...base, targetNet: 80_000 }),
      "bracket-filling",
    );
    // SIPP fills to the £50,270 ceiling: 50,270 / 0.75 gross.
    expect(o.draws.sipp).toBeCloseTo(50_270 / 0.75, 0);
    expect(o.draws.gia).toBeGreaterThan(0);
    expect(o.draws.isa).toBeUndefined();
  });

  it("reports a shortfall when balances cannot fund the target", () => {
    const r = compareWithdrawalStrategies({
      ...base,
      balances: { isa: 10_000 },
      targetNet: 25_000,
    });
    for (const o of r.outcomes) expect(o.shortfall).toBe(15_000);
    expect(r.best.selected).toBeNull();
  });

  it("excludes the SIPP below the UK minimum access age", () => {
    const r = compareWithdrawalStrategies({ ...base, age: 40 });
    const o = get(r, "taxable-first");
    expect(o.draws.sipp).toBeUndefined();
    expect(o.warnings).toContain("sipp-not-yet-accessible");
  });

  it("flags the UK 60% zone and PA taper when ordinary income is between £100k and £125,140", () => {
    const r = compareWithdrawalStrategies({
      ...base,
      balances: { sipp: 500_000 },
      otherOrdinaryIncome: 80_000,
      targetNet: 30_000,
    });
    const o = get(r, "taxable-first");
    expect(o.warnings).toContain("uk-60-percent-zone");
    expect(o.warnings).toContain("uk-pa-taper");
  });

  it("compares the same draws in both countries and treats the ISA as US-taxable", () => {
    const r = compareWithdrawalStrategies({
      ...base,
      usPerson: true,
      balances: { isa: 200_000 },
      isaGrowthFraction: 0.6,
      otherOrdinaryIncome: 80_000,
      targetNet: 40_000,
    });
    const o = get(r, "taxable-first");
    expect(o.ukView.totalTax).toBe(0);
    expect(o.usView.totalTax).toBeGreaterThan(0);
    expect(o.warnings).toContain("isa-pfic-constrained-funds");
    expect(r.best.us).not.toBeNull();
  });

  it("roth ladder converts spare bracket room to Roth with US-only tax", () => {
    const r = compareWithdrawalStrategies({
      ...base,
      residence: "us",
      usPerson: true,
      balances: { ira: 400_000, gia: 50_000 },
      targetNet: 10_000,
    });
    const o = get(r, "roth-ladder");
    expect(o.rothConversion).toBeGreaterThan(0);
    expect(o.conversionTax).toBeGreaterThan(0);
    expect(o.ukTax).toBe(0);
    expect(o.warnings).toContain("roth-conversion-us-only");
    expect(o.net).toBeCloseTo(10_000, 1);
  });

  it("roth ladder does nothing for a UK-only person and says so", () => {
    const o = get(compareWithdrawalStrategies(base), "roth-ladder");
    expect(o.rothConversion).toBe(0);
    expect(o.warnings).toContain("roth-conversion-not-applicable");
  });

  it("handles a zero target and empty balances", () => {
    const r = compareWithdrawalStrategies({
      ...base,
      balances: {},
      targetNet: 0,
    });
    for (const o of r.outcomes) {
      expect(o.gross).toBe(0);
      expect(o.shortfall).toBe(0);
    }
  });

  it("runs only the requested strategies", () => {
    const r = compareWithdrawalStrategies(base, ["proportional"]);
    expect(r.outcomes.map((o) => o.strategy)).toEqual(["proportional"]);
  });
});

describe("bracketFillCeiling", () => {
  it("uses personal allowance plus the basic-rate band for a UK-only person", () => {
    expect(bracketFillCeiling(base)).toBe(50_270);
  });

  it("uses the 12% US bracket top (plus standard deduction) for a US resident", () => {
    expect(bracketFillCeiling({ ...base, residence: "us" })).toBeCloseTo(
      (50_400 + 16_100) / 1.25,
      2,
    );
  });

  it("takes the lower of the two ceilings for a UK-resident US person", () => {
    // UK £50,270 is lower than the US £53,200 equivalent.
    expect(bracketFillCeiling({ ...base, usPerson: true })).toBe(50_270);
  });

  it("honours an explicit override and the MFS assumed brackets", () => {
    expect(bracketFillCeiling({ ...base, ordinaryCeiling: 30_000 })).toBe(
      30_000,
    );
    expect(
      bracketFillCeiling({ ...base, residence: "us", usFilingStatus: "mfs" }),
    ).toBeGreaterThan(0);
  });
});
