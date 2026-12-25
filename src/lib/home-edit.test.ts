import { describe, it, expect } from "vitest";
import { createExamplePlan } from "./example-plan";
import {
  addLifeEvent,
  createDefaultEvent,
  createDefaultHome,
  homeEquity,
  removeLifeEvent,
  setHome,
  updateLifeEvent,
} from "./home-edit";

describe("home edit helpers", () => {
  it("starts a home in the plan's reporting currency with no mortgage", () => {
    const home = createDefaultHome(createExamplePlan());
    expect(home.currency).toBe("GBP");
    expect(home.mortgage).toBeUndefined();
  });

  it("dates new events five years out, capped at the planning age", () => {
    const plan = createExamplePlan();
    expect(createDefaultEvent(plan, "buy-home", "a").age).toBe(40);
    plan.profile.currentAge = plan.profile.planningAge - 1;
    expect(createDefaultEvent(plan, "sell-home", "b").age).toBe(
      plan.profile.planningAge,
    );
  });

  it("adds, updates and removes events, dropping the list when it empties", () => {
    let plan = createExamplePlan();
    plan = addLifeEvent(plan, createDefaultEvent(plan, "sell-home", "s"));
    plan = updateLifeEvent(plan, "s", { age: 50 });
    expect(plan.lifeEvents?.[0].age).toBe(50);
    plan = removeLifeEvent(plan, "s");
    expect("lifeEvents" in plan).toBe(false);
  });

  it("removes the home key entirely when the home is cleared", () => {
    let plan = setHome(createExamplePlan(), {
      name: "Flat",
      value: 1,
      currency: "GBP",
      growthRate: 0,
    });
    expect(plan.home?.name).toBe("Flat");
    plan = setHome(plan, undefined);
    expect("home" in plan).toBe(false);
  });

  it("computes equity as value minus mortgage", () => {
    expect(
      homeEquity({
        name: "Flat",
        value: 750_000,
        currency: "GBP",
        growthRate: 0,
        mortgage: {
          balance: 400_000,
          annualRate: 0.04,
          termYears: 20,
          repayment: "repayment",
        },
      }),
    ).toBe(350_000);
  });
});
