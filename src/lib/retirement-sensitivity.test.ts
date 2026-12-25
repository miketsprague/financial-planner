import { describe, it, expect, vi } from "vitest";
import { createExamplePlan } from "./example-plan";
import {
  buildRetirementAgeTable,
  buildSensitivity,
} from "./retirement-sensitivity";

// Each case runs dozens of Monte Carlo simulations; CI runners are slow.
vi.setConfig({ testTimeout: 30_000 });

describe("buildRetirementAgeTable", () => {
  it("lists ±5 years and flags the planned age", () => {
    const table = buildRetirementAgeTable(createExamplePlan())!;
    expect(table.rows.map((r) => r.age)).toEqual([
      45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55,
    ]);
    expect(table.rows.filter((r) => r.isPlanned).map((r) => r.age)).toEqual([
      50,
    ]);
  });
  it("highlights the first age at or above the threshold, with success rising with age", () => {
    const table = buildRetirementAgeTable(createExamplePlan(), 0.05)!;
    expect(table.earliestAge).not.toBeNull();
    const first = table.rows.find((r) => r.age === table.earliestAge);
    expect(first?.meetsThreshold).toBe(true);
    expect(
      table.rows
        .filter((r) => r.age < table.earliestAge!)
        .every((r) => !r.meetsThreshold),
    ).toBe(true);
    expect(
      table.rows[table.rows.length - 1].successProbability,
    ).toBeGreaterThanOrEqual(table.rows[0].successProbability);
  });
  it("has no earliest age when the threshold is never met", () => {
    const plan = createExamplePlan();
    plan.cashFlow.retirementSpending.amount = 1e9;
    expect(buildRetirementAgeTable(plan)!.earliestAge).toBeNull();
  });
  it("skips ages beyond the planning age", () => {
    const plan = createExamplePlan();
    plan.profile.planningAge = plan.profile.retirementAge + 2;
    const ages = buildRetirementAgeTable(plan)!.rows.map((r) => r.age);
    expect(Math.max(...ages)).toBe(plan.profile.planningAge);
  });
  it("returns null for invalid thresholds or plans", () => {
    expect(buildRetirementAgeTable(createExamplePlan(), 1)).toBeNull();
    expect(buildRetirementAgeTable(createExamplePlan(), NaN)).toBeNull();
    const plan = createExamplePlan();
    plan.profile.retirementAge = plan.profile.currentAge;
    expect(buildRetirementAgeTable(plan)).toBeNull();
  });
});

describe("buildSensitivity", () => {
  const result = buildSensitivity(createExamplePlan())!;
  const row = (kind: string, delta: number) =>
    result.rows.find((r) => r.kind === kind && r.delta === delta)!;

  it("covers spending, return and FX steps", () => {
    expect(result.rows).toHaveLength(12);
  });
  it("needs a bigger pot when spending rises and a smaller one when it falls", () => {
    expect(row("spending", 0.2).potChange!).toBeGreaterThan(0);
    expect(row("spending", -0.2).potChange!).toBeLessThan(0);
  });
  it("needs a smaller pot when returns rise", () => {
    expect(row("return", 0.02).potChange!).toBeLessThan(0);
    expect(row("return", -0.02).potChange!).toBeGreaterThan(0);
  });
  it("moves with FX for a plan with USD amounts", () => {
    expect(
      result.rows.filter((r) => r.kind === "fx").some((r) => r.potChange !== 0),
    ).toBe(true);
  });
  it("does not mutate the plan", () => {
    const plan = createExamplePlan();
    buildSensitivity(plan);
    expect(plan).toEqual(createExamplePlan());
  });
  it("returns null potChange when a variant is unsolvable", () => {
    const plan = createExamplePlan();
    plan.cashFlow.retirementSpending.amount = 6e11;
    const r = buildSensitivity(plan)!;
    expect(
      r.rows.some((x) => x.requiredPot === null && x.potChange === null),
    ).toBe(true);
  });
  it("returns null for invalid input", () => {
    expect(buildSensitivity(createExamplePlan(), 0)).toBeNull();
    const plan = createExamplePlan();
    plan.profile.retirementAge = plan.profile.currentAge;
    expect(buildSensitivity(plan)).toBeNull();
  });
});
