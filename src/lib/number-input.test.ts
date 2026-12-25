import { describe, expect, it } from "vitest";
import { parseNumberDraft, sanitiseNumberDraft } from "./number-input";

describe("sanitiseNumberDraft", () => {
  it("keeps an empty draft empty", () => {
    expect(sanitiseNumberDraft("", false)).toBe("");
  });
  it("drops leading zeros before another digit", () => {
    expect(sanitiseNumberDraft("05", false)).toBe("5");
    expect(sanitiseNumberDraft("0007.5", false)).toBe("7.5");
  });
  it("keeps a single 0 and 0.x decimals", () => {
    expect(sanitiseNumberDraft("0", false)).toBe("0");
    expect(sanitiseNumberDraft("0.5", false)).toBe("0.5");
  });
  it("strips grouping commas and spaces", () => {
    expect(sanitiseNumberDraft("1,234, 567", false)).toBe("1234567");
  });
  it("rejects non-numeric text and a second decimal point", () => {
    expect(sanitiseNumberDraft("12a", false)).toBeNull();
    expect(sanitiseNumberDraft("1.2.3", false)).toBeNull();
  });
  it("allows a minus sign only when negatives are valid", () => {
    expect(sanitiseNumberDraft("-5", true)).toBe("-5");
    expect(sanitiseNumberDraft("-05", true)).toBe("-5");
    expect(sanitiseNumberDraft("-", true)).toBe("-");
    expect(sanitiseNumberDraft("-5", false)).toBeNull();
  });
  it("permits partial decimals while typing", () => {
    expect(sanitiseNumberDraft("12.", false)).toBe("12.");
    expect(sanitiseNumberDraft(".", false)).toBe(".");
  });
});

describe("parseNumberDraft", () => {
  it("treats blank and incomplete drafts as 0", () => {
    expect(parseNumberDraft("")).toBe(0);
    expect(parseNumberDraft("  ")).toBe(0);
    expect(parseNumberDraft("-")).toBe(0);
    expect(parseNumberDraft(".")).toBe(0);
  });
  it("parses integers, decimals and negatives", () => {
    expect(parseNumberDraft("1234")).toBe(1234);
    expect(parseNumberDraft("12.5")).toBe(12.5);
    expect(parseNumberDraft("-3")).toBe(-3);
  });
});
