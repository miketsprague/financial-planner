import { describe, it, expect } from "vitest";
import {
  meetsUkAutoEnrolmentMinimum,
  projectEmploymentIncome,
  salaryAtYear,
  ukAutoEnrolmentContribution,
  usEmployerMatch,
} from "./income-growth";

describe("salaryAtYear", () => {
  it("compounds growth", () => {
    expect(salaryAtYear(50_000, 0.03, 2)).toBeCloseTo(53_045);
  });
  it("returns the starting salary at year 0 and for invalid growth", () => {
    expect(salaryAtYear(50_000, 0.03, 0)).toBe(50_000);
    expect(salaryAtYear(50_000, NaN, 5)).toBe(50_000);
  });
  it("floors negative inputs", () => {
    expect(salaryAtYear(-1, 0.03, 1)).toBe(0);
    expect(salaryAtYear(100, -5, 1)).toBe(0);
  });
});

describe("ukAutoEnrolmentContribution", () => {
  it("applies rates to the qualifying earnings band", () => {
    const r = ukAutoEnrolmentContribution(40_000, 0.05, 0.03);
    expect(r.employer).toBeCloseTo((40_000 - 6_240) * 0.03);
    expect(r.employee).toBeCloseTo((40_000 - 6_240) * 0.05);
    expect(r.total).toBeCloseTo(r.employee + r.employer);
  });
  it("caps at the upper limit and is zero below the lower limit", () => {
    expect(
      ukAutoEnrolmentContribution(200_000, 0.05, 0.03).employer,
    ).toBeCloseTo((50_270 - 6_240) * 0.03);
    expect(ukAutoEnrolmentContribution(5_000, 0.05, 0.03).total).toBe(0);
  });
  it("checks statutory minimums", () => {
    expect(meetsUkAutoEnrolmentMinimum(0.05, 0.03)).toBe(true);
    expect(meetsUkAutoEnrolmentMinimum(0.02, 0.03)).toBe(false);
    expect(meetsUkAutoEnrolmentMinimum(0.06, 0.02)).toBe(false);
  });
});

describe("usEmployerMatch", () => {
  it("matches deferrals up to the cap", () => {
    const r = usEmployerMatch(100_000, 0.1, 0.5, 0.06);
    expect(r.employee).toBe(10_000);
    expect(r.employer).toBe(3_000);
  });
  it("gives no match when the employer does not match", () => {
    expect(usEmployerMatch(100_000, 0.1, 0, 0.06).employer).toBe(0);
  });
  it("caps deferral at the elective limit", () => {
    expect(usEmployerMatch(1_000_000, 0.5, 1, 1).employee).toBe(24_500);
  });
  it("caps employer match at the annual additions limit", () => {
    expect(usEmployerMatch(1_000_000, 0.5, 5, 1).employer).toBe(
      72_000 - 24_500,
    );
  });
});

describe("projectEmploymentIncome", () => {
  it("grows salary and employer contributions year by year (UK)", () => {
    const rows = projectEmploymentIncome({
      startingSalary: 40_000,
      growthRate: 0.05,
      years: 3,
      scheme: "uk-auto-enrolment",
      employeeRate: 0.05,
      employerRate: 0.03,
    });
    expect(rows).toHaveLength(4);
    expect(rows[0].salary).toBe(40_000);
    expect(rows[3].salary).toBeCloseTo(40_000 * 1.05 ** 3);
    expect(rows[3].employer).toBeGreaterThan(rows[0].employer);
  });
  it("models the US match, defaulting the cap to zero", () => {
    const withCap = projectEmploymentIncome({
      startingSalary: 100_000,
      growthRate: 0,
      years: 1,
      scheme: "us-401k",
      employeeRate: 0.06,
      employerRate: 1,
      matchCapRate: 0.06,
    });
    expect(withCap[1].employer).toBe(6_000);
    const noCap = projectEmploymentIncome({
      startingSalary: 100_000,
      growthRate: 0,
      years: 0,
      scheme: "us-401k",
      employeeRate: 0.06,
      employerRate: 1,
    });
    expect(noCap[0].employer).toBe(0);
  });
});
