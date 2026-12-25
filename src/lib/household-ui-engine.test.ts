import { describe, it, expect } from "vitest";
import { createExamplePlan } from "./example-plan";
import {
  allAccounts,
  computeHouseholdAnnualSavings,
  computeHouseholdNetWorth,
  computeHouseholdPlannedContributions,
  householdRetirementAge,
  householdRetirementInputs,
  isValidHousehold,
  projectHousehold,
  projectHouseholdWithReturnShock,
  createSoloHousehold,
} from "./household";
import { createDefaultHousehold, removePartner } from "./household-edit";
import { runMonteCarloSimulation } from "./monte-carlo";
import { solveRequiredPortfolio } from "./required-portfolio";
import { computeInsights } from "./insights";
import {
  annualSavingsForPlan,
  netWorthForPlan,
  projectForPlan,
} from "./plan-engine";
import { computeNetWorth, projectPlan } from "./calculations";
import type { Account, Plan } from "@/types";

const account = (id: string, balance: number, extra: Partial<Account> = {}) =>
  ({
    id,
    name: id,
    type: "cash",
    currency: "GBP",
    balance,
    annualContribution: 0,
    expectedReturn: 0.04,
    ...extra,
  }) satisfies Account;

function couple(): Plan {
  const base = createExamplePlan();
  const plan: Plan = {
    ...base,
    household: createSoloHousehold({ isUsPerson: false }),
    profile: {
      ...base.profile,
      currentAge: 40,
      retirementAge: 60,
      planningAge: 90,
      isUsPerson: false,
      reportingCurrency: "GBP",
    },
    cashFlow: {
      takeHomeIncome: { amount: 50000, currency: "GBP" },
      currentSpending: { amount: 40000, currency: "GBP" },
      retirementSpending: { amount: 30000, currency: "GBP" },
    },
    accounts: [account("p", 100000)],
    goals: [],
    benefits: [],
    assumptions: { ...base.assumptions, returnVolatility: 0.1 },
  };
  const household = createDefaultHousehold(plan);
  return {
    ...plan,
    household: {
      ...household,
      partner: {
        ...household.partner!,
        currentAge: 38,
        retirementAge: 65,
        planningAge: 92,
        takeHomeIncome: { amount: 30000, currency: "GBP" },
        accounts: [account("q", 50000)],
      },
      jointAccounts: [account("j", 20000)],
    },
  };
}

describe("household retirement age and validity", () => {
  it("uses the later retirement, expressed in the primary's age", () => {
    expect(householdRetirementAge(couple())).toBe(67);
  });

  it("falls back to the profile retirement age without a partner", () => {
    const single = removePartner(couple());
    expect(householdRetirementAge(single)).toBe(60);
  });

  it("is invalid when the partner's ages are out of order", () => {
    const plan = couple();
    plan.household.partner!.retirementAge = 30;
    expect(isValidHousehold(plan)).toBe(false);
    expect(isValidHousehold(couple())).toBe(true);
  });
});

describe("household totals", () => {
  it("sums primary, partner and joint accounts", () => {
    expect(allAccounts(couple()).map((a) => a.id)).toEqual(["p", "q", "j"]);
    expect(computeHouseholdNetWorth(couple())).toBe(170000);
  });

  it("sums planned contributions across owners", () => {
    const plan = couple();
    plan.household.partner!.accounts[0].annualContribution = 3000;
    plan.accounts[0].annualContribution = 1000;
    expect(computeHouseholdPlannedContributions(plan)).toBe(4000);
  });

  it("adds both incomes before subtracting spending", () => {
    expect(computeHouseholdAnnualSavings(couple())).toBe(40000);
  });

  it("ignores income of a person who is retired or not working", () => {
    const plan = couple();
    plan.household.partner!.employment = "retired";
    plan.household.primaryEmployment = "not-working";
    expect(computeHouseholdAnnualSavings(plan)).toBe(-40000);
  });
});

describe("plan-engine facade", () => {
  it("returns household numbers when the plan has a household", () => {
    const plan = couple();
    expect(projectForPlan(plan)).toEqual(projectHousehold(plan));
    expect(netWorthForPlan(plan)).toBe(170000);
    expect(annualSavingsForPlan(plan)).toBe(40000);
  });

  it("returns primary-only numbers without a partner", () => {
    const single = removePartner(couple());
    expect(projectForPlan(single).map((p) => p.closingBalance)).toEqual(
      projectPlan(single).map((p) => p.closingBalance),
    );
    expect(netWorthForPlan(single)).toBe(computeNetWorth(single));
  });
});

describe("household projection details", () => {
  it("applies shared goals to the household projection", () => {
    const plan = couple();
    plan.goals = [
      {
        id: "g",
        name: "Car",
        age: 45,
        amount: 10000,
        currency: "GBP",
        kind: "expense",
      },
    ];
    const point = projectHousehold(plan).find((p) => p.age === 45)!;
    expect(point.goals).toBe(-10000);
  });

  it("applies the return shock to every account", () => {
    const plan = couple();
    const up = projectHouseholdWithReturnShock(plan, () => 0.1);
    expect(up[0].investmentGrowth).toBeCloseTo(170000 * 0.14, 6);
  });
});

describe("householdRetirementInputs", () => {
  it("returns null with an invalid household", () => {
    const invalid = couple();
    invalid.household.partner!.retirementAge = 30;
    expect(householdRetirementInputs(invalid)).toBeNull();
  });

  it("covers every year from household retirement to the last planning age", () => {
    const inputs = householdRetirementInputs(couple())!;
    expect(inputs.startAge).toBe(67);
    expect(inputs.netFlows).toHaveLength(94 - 67 + 1);
    expect(inputs.expectedReturn).toBeCloseTo(0.04, 10);
  });

  it("averages returns when every balance is zero", () => {
    const plan = couple();
    plan.accounts[0].balance = 0;
    plan.household.partner!.accounts[0].balance = 0;
    plan.household.jointAccounts[0].balance = 0;
    plan.household.jointAccounts[0].expectedReturn = 0.06;
    expect(householdRetirementInputs(plan)!.expectedReturn).toBeCloseTo(
      0.14 / 3,
      10,
    );
  });
});

describe("household Monte Carlo", () => {
  it("simulates the household rather than the primary person alone", () => {
    const plan = couple();
    const single = removePartner(plan);
    const household = runMonteCarloSimulation(plan);
    const alone = runMonteCarloSimulation(single);
    expect(household.percentiles[0].p50).toBeGreaterThan(
      alone.percentiles[0].p50,
    );
    expect(household.percentiles.at(-1)!.age).toBe(94);
  });

  it("matches the deterministic household projection at zero volatility", () => {
    const plan = couple();
    plan.assumptions.returnVolatility = 0;
    const mc = runMonteCarloSimulation(plan);
    const det = projectHousehold(plan);
    expect(mc.percentiles.map((p) => p.p50)).toEqual(
      det.map((p) => p.closingBalance),
    );
  });

  it("returns an empty result for an invalid household", () => {
    const plan = couple();
    plan.household.partner!.retirementAge = 30;
    expect(runMonteCarloSimulation(plan).runs).toBe(0);
  });
});

describe("household required portfolio", () => {
  it("solves a different number than the primary person alone", () => {
    const plan = couple();
    const single = removePartner(plan);
    const joint = solveRequiredPortfolio(plan)!;
    const alone = solveRequiredPortfolio(single)!;
    expect(joint.requiredPot).not.toBeCloseTo(alone.requiredPot, 0);
    expect(joint.successProbability).toBeGreaterThanOrEqual(0.9);
  });

  it("needs a smaller pot when the survivor keeps less spending", () => {
    const lean = couple();
    lean.household.survivorSpendingRatio = 0.5;
    expect(solveRequiredPortfolio(lean)!.requiredPot).toBeLessThan(
      solveRequiredPortfolio(couple())!.requiredPot,
    );
  });

  it("returns null for an invalid household", () => {
    const plan = couple();
    plan.household.partner!.retirementAge = 30;
    expect(solveRequiredPortfolio(plan)).toBeNull();
  });
});

describe("household insights", () => {
  it("flags the partner's early UK pension access", () => {
    const plan = couple();
    plan.household.partner!.retirementAge = 50;
    plan.household.partner!.accounts[0].type = "uk-sipp";
    const ids = computeInsights(plan, null).map((i) => i.id);
    expect(ids).toContain("early-uk-pension-access");
  });

  it("does not flag early access for a late-retiring partner", () => {
    const plan = couple();
    plan.household.partner!.accounts[0].type = "uk-sipp";
    const ids = computeInsights(plan, null).map((i) => i.id);
    expect(ids).not.toContain("early-uk-pension-access");
  });

  it("notes the filing election when someone is a US person", () => {
    const plan = couple();
    plan.household.partner!.isUsPerson = true;
    const auto = computeInsights(plan, null).find(
      (i) => i.id === "household-us-filing",
    )!;
    expect(auto.detail).toContain("lower-tax");
    plan.household.filingElection = "mfs";
    const mfs = computeInsights(plan, null).find(
      (i) => i.id === "household-us-filing",
    )!;
    expect(mfs.detail).toContain("separately (MFS)");
    plan.household.filingElection = "mfj";
    expect(
      computeInsights(plan, null).find((i) => i.id === "household-us-filing")!
        .detail,
    ).toContain("jointly (MFJ)");
  });

  it("omits the filing note when nobody is a US person", () => {
    const ids = computeInsights(couple(), null).map((i) => i.id);
    expect(ids).not.toContain("household-us-filing");
  });

  it("counts every account when judging cash concentration", () => {
    const plan = couple();
    plan.accounts[0].type = "us-401k";
    plan.household.partner!.accounts[0].balance = 1_000_000;
    expect(computeInsights(plan, null).map((i) => i.id)).toContain(
      "concentrated-cash",
    );
  });
});
