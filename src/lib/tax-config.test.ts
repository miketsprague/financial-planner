import { describe, expect, it } from "vitest";
import {
  UK_TAX_TABLES,
  UNVERIFIED_OMITTED,
  US_TAX_TABLES,
  getUkTaxTables,
  getUsTaxTables,
} from "./tax-config";

const allTables = [
  ...Object.values(UK_TAX_TABLES).flatMap((y) => Object.entries(y)),
  ...Object.values(US_TAX_TABLES).flatMap((y) => Object.entries(y)),
];

describe("tax config tables", () => {
  it.each(allTables)(
    "%s has taxYear, sources with URL and access date",
    (_name, table) => {
      expect(table.taxYear).toMatch(/^\d{4}(\/\d{2})?$/);
      expect(table.sources.length).toBeGreaterThan(0);
      for (const s of table.sources) {
        expect(s.url).toMatch(/^https:\/\//);
        expect(s.accessedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    },
  );

  it("keys each year's tables by their own taxYear", () => {
    for (const [key, tables] of Object.entries(UK_TAX_TABLES)) {
      for (const t of Object.values(tables)) expect(t.taxYear).toBe(key);
    }
    for (const [key, tables] of Object.entries(US_TAX_TABLES)) {
      for (const t of Object.values(tables)) expect(t.taxYear).toBe(key);
    }
  });

  it("flags only pension (secondary), pension access, assumed MFS brackets (unverified) and foreign reporting (secondary)", () => {
    const flagged = allTables.filter(
      ([, t]) => t.verifiedStatus !== "verified",
    );
    expect(flagged.map(([n, t]) => [n, t.verifiedStatus])).toEqual([
      ["pension", "secondary"],
      ["pensionAccess", "unverified"],
      ["ordinaryBracketsMfsAssumed", "unverified"],
      ["foreignTaxCredit", "unverified"],
      ["foreignReporting", "secondary"],
    ]);
  });

  it("encodes verified UK 2026/27 headline figures", () => {
    const uk = getUkTaxTables("2026/27")!;
    expect(uk.incomeTax.values.personalAllowance).toBe(12_570);
    expect(uk.incomeTax.values.taperEnd).toBe(125_140);
    expect(uk.dividends.values.higherRate).toBe(0.3575);
    expect(uk.capitalGainsTax.values.annualExemptAmount).toBe(3_000);
    expect(uk.isa.values.annualLimit).toBe(20_000);
  });

  it("encodes verified US 2026 headline figures with ascending brackets", () => {
    const us = getUsTaxTables("2026")!;
    expect(us.standardDeduction.values.mfj).toBe(32_200);
    expect(us.longTermCapitalGains.values.zeroRateUpTo.mfj).toBe(98_900);
    expect(us.niit.values.magiThreshold.mfs).toBe(125_000);
    expect(us.feie.values.exclusionLimit).toBe(132_900);
    expect(us.rmd.values.startAge).toBe(73);
    for (const b of [
      us.ordinaryBrackets.values.single,
      us.ordinaryBrackets.values.mfj,
    ]) {
      expect(b.map((x) => x.over)).toEqual(
        [...b.map((x) => x.over)].sort((x, y) => x - y),
      );
    }
  });

  it("returns undefined for unconfigured years", () => {
    expect(getUkTaxTables("2030/31")).toBeUndefined();
    expect(getUsTaxTables("2030")).toBeUndefined();
  });

  it("lists omitted unverified items", () => {
    expect(UNVERIFIED_OMITTED.length).toBeGreaterThan(0);
  });
});
