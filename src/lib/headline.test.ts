import { describe, it, expect } from "vitest";
import { createExamplePlan } from "@/lib/example-plan";
import { todaysMoneyValue } from "@/lib/calculations";
import { createDefaultHousehold } from "@/lib/household-edit";
import { computeHeadlineFigures, getTaxAssumptionStatus } from "./headline";

describe("computeHeadlineFigures with a household", () => {
  it("deflates to today's money over the household retirement horizon", () => {
    const plan = createExamplePlan();
    plan.assumptions.inflationRate = 0.03;
    plan.household = createDefaultHousehold(plan);
    plan.household.partner!.retirementAge = plan.profile.retirementAge + 5;
    plan.household.partner!.planningAge = plan.profile.planningAge + 5;
    const years = plan.profile.retirementAge + 5 - plan.profile.currentAge;

    const f = computeHeadlineFigures(plan, 0, 1_000_000, "todays");

    expect(f.projected).toBeCloseTo(todaysMoneyValue(1_000_000, 0.03, years));
  });
});

describe("computeHeadlineFigures", () => {
  it("deflates the nominal balance by the reporting currency CPI, not the raw inflationRate", () => {
    const plan = createExamplePlan();
    plan.profile.reportingCurrency = "USD";
    plan.assumptions.inflationRate = 0.02;
    plan.assumptions.usInflationRate = 0.05;
    plan.assumptions.separateInflationPaths = true;
    const years = plan.profile.retirementAge - plan.profile.currentAge;

    const f = computeHeadlineFigures(plan, 500_000, 1_000_000, "todays");

    expect(f.projected).toBeCloseTo(todaysMoneyValue(1_000_000, 0.05, years));
    expect(f.difference).toBeCloseTo((f.projected ?? 0) - 500_000);
  });

  it("leaves the balance nominal and inflates the number on the nominal basis", () => {
    const plan = createExamplePlan();
    plan.profile.reportingCurrency = "GBP";
    plan.assumptions.inflationRate = 0.03;
    const years = plan.profile.retirementAge - plan.profile.currentAge;

    const f = computeHeadlineFigures(plan, 500_000, 1_000_000, "nominal");

    expect(f.projected).toBe(1_000_000);
    expect(f.requiredPot).toBeCloseTo(500_000 * 1.03 ** years);
  });

  it("returns null projected and difference when no balance is available", () => {
    const f = computeHeadlineFigures(createExamplePlan(), 1, null, "todays");
    expect(f.projected).toBeNull();
    expect(f.difference).toBeNull();
  });

  it("does not inflate when retirement is now", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = plan.profile.currentAge;
    const f = computeHeadlineFigures(plan, 100, 200, "nominal");
    expect(f.requiredPot).toBe(100);
  });
});

describe("getTaxAssumptionStatus", () => {
  it("flags unverified figures and labels the tax years", () => {
    const s = getTaxAssumptionStatus();
    expect(s.hasUnverifiedFigures).toBe(true);
    expect(s.weakestStatus).toBe("unverified");
    expect(s.taxYearLabel).toBe("UK 2026/27 · US 2026");
  });
});
