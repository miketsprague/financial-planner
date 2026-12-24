import { describe, it, expect } from "vitest";
import { isHouseholdEnabled } from "./feature-flags";

describe("isHouseholdEnabled", () => {
  it("is off by default", () => {
    expect(isHouseholdEnabled(undefined)).toBe(false);
    expect(isHouseholdEnabled("")).toBe(false);
  });
  it("is on only for 'true'", () => {
    expect(isHouseholdEnabled("true")).toBe(true);
  });
});
