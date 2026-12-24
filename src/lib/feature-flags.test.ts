import { describe, it, expect } from "vitest";
import { isHouseholdEnabled, isWrapperTaxEnabled } from "./feature-flags";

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
