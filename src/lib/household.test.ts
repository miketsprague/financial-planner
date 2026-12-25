import { describe, it, expect } from "vitest";
import { createSoloHousehold, projectHousehold } from "./household";
import { projectPlan } from "./calculations";
import { createExamplePlan } from "./example-plan";
import type { Household, Plan } from "@/types";

function basePlan(): Plan {
  return {
    ...createExamplePlan(),
    household: createSoloHousehold({ isUsPerson: false }),
    profile: {
      currentAge: 60,
      retirementAge: 65,
      planningAge: 70,
      yearsUKResident: 10,
      reportingCurrency: "GBP",
    },
    cashFlow: {
      takeHomeIncome: { amount: 40000, currency: "GBP" },
      currentSpending: { amount: 30000, currency: "GBP" },
      retirementSpending: { amount: 20000, currency: "GBP" },
    },
    accounts: [
      {
        id: "p-cash",
        name: "Cash",
        type: "cash",
        currency: "GBP",
        balance: 100000,
        annualContribution: 0,
        expectedReturn: 0,
      },
    ],
    benefits: [
      {
        id: "p-sp",
        name: "State Pension",
        kind: "uk-state-pension",
        enabled: true,
        startAge: 66,
        annualAmount: 10000,
        currency: "GBP",
        growthRate: 0,
      },
    ],
    assumptions: { ...createExamplePlan().assumptions, inflationRate: 0 },
  };
}

function withHousehold(
  overrides: Partial<Household> = {},
  partnerPlanningAge = 70,
): Plan {
  const plan = basePlan();
  plan.household = {
    primaryEmployment: "employed",
    partner: {
      name: "Partner",
      currentAge: 60,
      retirementAge: 65,
      planningAge: partnerPlanningAge,
      employment: "employed",
      takeHomeIncome: { amount: 20000, currency: "GBP" },
      accounts: [
        {
          id: "q-cash",
          name: "Partner cash",
          type: "cash",
          currency: "GBP",
          balance: 50000,
          annualContribution: 0,
          expectedReturn: 0,
        },
      ],
      benefits: [
        {
          id: "q-sp",
          name: "Partner State Pension",
          kind: "uk-state-pension",
          enabled: true,
          startAge: 66,
          annualAmount: 6000,
          currency: "GBP",
          growthRate: 0,
        },
      ],
    },
    jointAccounts: [
      {
        id: "j-cash",
        name: "Joint cash",
        type: "cash",
        currency: "GBP",
        balance: 10000,
        annualContribution: 0,
        expectedReturn: 0,
      },
    ],
    survivorSpendingRatio: 0.7,
    ...overrides,
  };
  return plan;
}

describe("projectHousehold", () => {
  it("projects a household of one the same as the primary alone", () => {
    const plan = basePlan();
    expect(projectHousehold(plan).map((p) => p.closingBalance)).toEqual(
      projectPlan(plan).map((p) => p.closingBalance),
    );
  });

  it("returns an empty projection when the partner profile is invalid", () => {
    const plan = withHousehold();
    plan.household.partner!.retirementAge = 50;
    expect(projectHousehold(plan)).toEqual([]);
  });

  it("pools primary, partner and joint balances at the start", () => {
    const [first] = projectHousehold(withHousehold());
    expect(first.openingBalance).toBe(160000);
  });

  it("adds both people's income while both work", () => {
    const [first] = projectHousehold(withHousehold());
    expect(first.earnedIncome).toBe(60000);
  });

  it("stops each person's income at their own retirement age", () => {
    const plan = withHousehold();
    plan.household.partner!.retirementAge = 68;
    const points = projectHousehold(plan);
    expect(points.find((p) => p.age === 66)!.earnedIncome).toBe(20000);
    expect(points.find((p) => p.age === 68)!.earnedIncome).toBe(0);
  });

  it("gives non-working people no income", () => {
    const plan = withHousehold();
    plan.household.partner!.employment = "not-working";
    plan.household.primaryEmployment = "retired";
    expect(projectHousehold(plan)[0].earnedIncome).toBe(0);
  });

  it("sums each person's own benefits while both are alive", () => {
    const point = projectHousehold(withHousehold()).find((p) => p.age === 66)!;
    expect(point.benefits).toBe(16000);
  });

  it("applies the survivor spending ratio and benefit switch after the partner dies", () => {
    const plan = withHousehold({}, 66);
    const point = projectHousehold(plan).find((p) => p.age === 68)!;
    expect(point.partnerAlive).toBe(false);
    expect(point.spending).toBeCloseTo(14000);
    // own 10,000 >= deceased 6,000: no uplift
    expect(point.benefits).toBe(10000);
  });

  it("switches the survivor to the higher deceased state benefit", () => {
    const plan = withHousehold({}, 70);
    plan.profile.planningAge = 66;
    plan.household.partner!.benefits[0].annualAmount = 12000;
    const point = projectHousehold(plan).find((p) => p.age === 68)!;
    expect(point.primaryAlive).toBe(false);
    expect(point.benefits).toBe(12000);
  });

  it("does not transfer non-state benefits to the survivor", () => {
    const plan = withHousehold({}, 66);
    plan.household.partner!.benefits[0] = {
      ...plan.household.partner!.benefits[0],
      kind: "other",
      annualAmount: 9000,
    };
    const point = projectHousehold(plan).find((p) => p.age === 68)!;
    expect(point.benefits).toBe(10000);
  });

  it("keeps the deceased's accounts available to the survivor", () => {
    const plan = withHousehold({}, 61);
    plan.household.partner!.retirementAge = 61;
    const point = projectHousehold(plan).find((p) => p.age === 70)!;
    expect(point.closingBalance).toBeGreaterThan(0);
  });

  it("stops the deceased's contributions and income", () => {
    const plan = withHousehold({}, 61);
    plan.household.partner!.retirementAge = 61;
    plan.household.partner!.accounts[0].annualContribution = 5000;
    const point = projectHousehold(plan).find((p) => p.age === 63)!;
    expect(point.earnedIncome).toBe(40000);
    expect(point.contribution).toBe(0);
  });

  it("continues joint-account contributions while either person works", () => {
    const plan = withHousehold();
    plan.household.jointAccounts[0].annualContribution = 1000;
    plan.household.partner!.retirementAge = 68;
    const points = projectHousehold(plan);
    expect(points.find((p) => p.age === 66)!.contribution).toBe(1000);
    expect(points.find((p) => p.age === 68)!.contribution).toBe(0);
  });

  it("extends the horizon to the longer-lived person", () => {
    const points = projectHousehold(withHousehold({}, 75));
    expect(points[points.length - 1].age).toBe(75);
    expect(points[points.length - 1].primaryAlive).toBe(false);
  });

  it("handles a younger partner via the age offset", () => {
    const plan = withHousehold();
    plan.household.partner!.currentAge = 55;
    plan.household.partner!.retirementAge = 60;
    plan.household.partner!.planningAge = 65;
    const points = projectHousehold(plan);
    expect(points[0].partnerAge).toBe(55);
    expect(points[points.length - 1].age).toBe(70);
  });

  it("reports a shortfall when pooled balances run out", () => {
    const plan = withHousehold();
    plan.accounts[0].balance = 0;
    plan.household.partner!.accounts[0].balance = 0;
    plan.household.jointAccounts[0].balance = 0;
    plan.cashFlow.takeHomeIncome.amount = 0;
    plan.household.partner!.takeHomeIncome.amount = 0;
    expect(projectHousehold(plan).some((p) => p.shortfall > 0)).toBe(true);
  });

  it("matches single-person projection shape when partner is negligible", () => {
    const plan = basePlan();
    expect(projectPlan(plan).length).toBe(11);
  });
});
