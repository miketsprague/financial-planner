import { describe, expect, it } from "vitest";
import { createExamplePlan } from "./example-plan";
import { createDefaultHousehold } from "./household-edit";
import { applyPreset } from "./scenarios";
import { solveTaxAwareRequiredPortfolio } from "./tax-aware-solver";
import {
  deltaVsBaseline,
  summarisePlan,
  summariseScenarios,
} from "./scenario-view";

describe("summarisePlan", () => {
  it("reports number, success chance, projected pot and gap on a today's-money basis", () => {
    const row = summarisePlan("a", "A", createExamplePlan());
    expect(row.requiredPot).toBeGreaterThan(0);
    expect(row.successProbability).toBeGreaterThanOrEqual(0);
    expect(row.successProbability).toBeLessThanOrEqual(1);
    expect(row.gap).toBeCloseTo(row.projected! - row.requiredPot!, 6);
  });

  it("solves the number after tax, which needs at least the pre-tax pot", () => {
    const plan = createExamplePlan();
    const row = summarisePlan("a", "A", plan);
    const afterTax = solveTaxAwareRequiredPortfolio(plan)!;
    expect(row.requiredPot).toBeCloseTo(afterTax.requiredPot, 6);
    expect(row.requiredPot!).toBeGreaterThanOrEqual(afterTax.preTaxRequiredPot);
  });

  it("uses the household's retirement age for a household plan", () => {
    const plan = createExamplePlan();
    const row = summarisePlan("h", "H", {
      ...plan,
      household: createDefaultHousehold(plan),
    });
    expect(row.retirementAge).toBeGreaterThanOrEqual(
      plan.profile.retirementAge,
    );
  });

  it("returns no number or gap when the plan cannot be solved", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = plan.profile.currentAge - 1;
    const row = summarisePlan("x", "X", plan);
    expect(row.requiredPot).toBeNull();
    expect(row.gap).toBeNull();
  });
});

describe("summariseScenarios and deltaVsBaseline", () => {
  it("retiring later needs a different pot than the baseline", () => {
    const plan = createExamplePlan();
    const later = applyPreset(plan, { kind: "retire-later" })!;
    const { baseline, scenarios } = summariseScenarios(plan, [
      { id: "l", name: "Later", plan: later },
    ]);
    const delta = deltaVsBaseline(baseline, scenarios[0]);
    expect(delta.requiredPot).not.toBeNull();
    expect(delta.requiredPot).not.toBe(0);
    expect(delta.successProbability).toBeCloseTo(
      scenarios[0].successProbability - baseline.successProbability,
      9,
    );
  });

  it("does not compare money across reporting currencies", () => {
    const plan = createExamplePlan();
    const us = applyPreset(plan, { kind: "move-to-us" })!;
    const { baseline, scenarios } = summariseScenarios(plan, [
      { id: "u", name: "US", plan: us },
    ]);
    expect(scenarios[0].currency).toBe("USD");
    expect(deltaVsBaseline(baseline, scenarios[0]).requiredPot).toBeNull();
  });
});
