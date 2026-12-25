import { describe, it, expect } from "vitest";
import { isUsableGbpPerUsd, toDualCurrency } from "./dual-currency";

describe("isUsableGbpPerUsd", () => {
  it("accepts only finite positive rates", () => {
    expect(isUsableGbpPerUsd(0.79)).toBe(true);
    expect(isUsableGbpPerUsd(0)).toBe(false);
    expect(isUsableGbpPerUsd(-1)).toBe(false);
    expect(isUsableGbpPerUsd(Number.NaN)).toBe(false);
    expect(isUsableGbpPerUsd(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("toDualCurrency", () => {
  it("converts a GBP amount to USD at the inverse rate", () => {
    const d = toDualCurrency(790_000, "GBP", 0.79)!;
    expect(d.gbp).toBe(790_000);
    expect(d.usd).toBeCloseTo(1_000_000, 6);
    expect(d.usdPerGbp).toBeCloseTo(1 / 0.79, 10);
    expect(d.gbpPerUsd).toBe(0.79);
  });

  it("converts a USD amount to GBP", () => {
    const d = toDualCurrency(1_000_000, "USD", 0.8)!;
    expect(d.usd).toBe(1_000_000);
    expect(d.gbp).toBeCloseTo(800_000, 6);
  });

  it("returns null for an unusable rate rather than silently using 1:1", () => {
    expect(toDualCurrency(100, "GBP", 0)).toBeNull();
    expect(toDualCurrency(100, "USD", Number.NaN)).toBeNull();
  });

  it("returns null for a non-finite amount", () => {
    expect(toDualCurrency(Number.NaN, "GBP", 0.8)).toBeNull();
  });
});
