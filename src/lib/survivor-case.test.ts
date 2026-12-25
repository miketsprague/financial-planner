import { describe, it, expect } from "vitest";
import {
  applySurvivorScenario,
  computeSurvivorCase,
  normaliseSurvivorInput,
} from "./survivor-case";
import { solveRequiredPortfolio } from "./required-portfolio";
import { solveSingleFilerYear } from "./tax-aware-solver";
import { projectHousehold } from "./household";
import { createExamplePlan } from "./example-plan";
import type { Account, AccountType, Benefit, Plan } from "@/types";

const account = (
  id: string,
  type: AccountType,
  balance: number,
  currency: Account["currency"] = "GBP",
): Account => ({
  id,
  name: id,
  type,
  currency,
  balance,
  annualContribution: 0,
  expectedReturn: 0.04,
});

const benefit = (
  id: string,
  kind: Benefit["kind"],
  annualAmount: number,
  startAge: number,
): Benefit => ({
  id,
  name: id,
  kind,
  enabled: true,
  startAge,
  annualAmount,
  currency: "GBP",
  growthRate: 0,
});

function householdPlan(opts: { usPerson?: boolean } = {}): Plan {
  const p = createExamplePlan();
  return {
    ...p,
    profile: {
      ...p.profile,
      currentAge: 60,
      retirementAge: 65,
      planningAge: 90,
      reportingCurrency: "GBP",
    },
    cashFlow: {
      ...p.cashFlow,
      retirementSpending: { amount: 50_000, currency: "GBP" },
    },
    accounts: [
      account("sipp", "uk-sipp", 400_000),
      account("gia", "uk-taxable", 100_000),
    ],
    goals: [],
    benefits: [benefit("sp", "uk-state-pension", 12_000, 67)],
    assumptions: { ...p.assumptions, simulationRuns: 500 },
    household: {
      primaryIsUsPerson: opts.usPerson ?? false,
      primaryEmployment: "employed",
      survivorSpendingRatio: 0.7,
      jointAccounts: [],
      partner: {
        name: "Partner",
        isUsPerson: opts.usPerson ?? false,
        currentAge: 58,
        retirementAge: 63,
        planningAge: 90,
        employment: "employed",
        takeHomeIncome: { amount: 20_000, currency: "GBP" },
        accounts: [account("p-sipp", "uk-sipp", 150_000)],
        benefits: [benefit("p-sp", "uk-state-pension", 6_000, 67)],
      },
    },
  };
}

describe("normaliseSurvivorInput", () => {
  it("returns null without a household", () => {
    const plan = { ...householdPlan(), household: undefined };
    expect(
      normaliseSurvivorInput(plan, { deceased: "primary", deathAge: 80 }),
    ).toBeNull();
  });

  it("returns null when the household ages are invalid", () => {
    const plan = householdPlan();
    plan.household!.partner.retirementAge = 50;
    expect(
      normaliseSurvivorInput(plan, { deceased: "primary", deathAge: 80 }),
    ).toBeNull();
  });

  it("clamps the death age to the deceased's own lifespan and rounds it", () => {
    const plan = householdPlan();
    const norm = (deceased: "primary" | "partner", deathAge: number) =>
      normaliseSurvivorInput(plan, { deceased, deathAge })!.deathAge;
    expect(norm("primary", 200)).toBe(90);
    expect(norm("primary", 10)).toBe(61);
    expect(norm("partner", 79.6)).toBe(80);
    expect(norm("partner", Number.NaN)).toBe(59);
  });

  it("defaults the spending ratio to the household's and clamps overrides to 0–1", () => {
    const plan = householdPlan();
    const ratio = (spendingRatio?: number) =>
      normaliseSurvivorInput(plan, {
        deceased: "primary",
        deathAge: 80,
        spendingRatio,
      })!.spendingRatio;
    expect(ratio()).toBe(0.7);
    expect(ratio(1.5)).toBe(1);
    expect(ratio(-1)).toBe(0);
    expect(ratio(Number.NaN)).toBe(0);
  });
});

describe("applySurvivorScenario", () => {
  it("cuts the deceased's life short without mutating the original plan", () => {
    const plan = householdPlan();
    const before = JSON.stringify(plan);
    const next = applySurvivorScenario(plan, {
      deceased: "partner",
      deathAge: 61,
      spendingRatio: 0.5,
    });
    expect(next.household!.partner.planningAge).toBe(61);
    expect(next.household!.partner.retirementAge).toBe(61);
    expect(next.household!.survivorSpendingRatio).toBe(0.5);
    expect(next.profile.planningAge).toBe(90);
    expect(JSON.stringify(plan)).toBe(before);
  });

  it("can end the primary person's life instead", () => {
    const next = applySurvivorScenario(householdPlan(), {
      deceased: "primary",
      deathAge: 75,
      spendingRatio: 0.7,
    });
    expect(next.profile.planningAge).toBe(75);
    expect(next.household!.partner.planningAge).toBe(90);
  });
});

describe("computeSurvivorCase", () => {
  it("returns null without a valid household", () => {
    const plan = { ...householdPlan(), household: undefined };
    expect(
      computeSurvivorCase(plan, { deceased: "primary", deathAge: 80 }),
    ).toBeNull();
  });

  it("matches the household solver for the baseline pot", () => {
    const plan = householdPlan();
    const r = computeSurvivorCase(plan, { deceased: "primary", deathAge: 80 })!;
    expect(r.bothLiveRequiredPot).toBeCloseTo(
      solveRequiredPortfolio(plan)!.requiredPot,
      6,
    );
    expect(r.afterTax).toBe(false);
  });

  it("needs a smaller pot when the survivor keeps less spending", () => {
    const plan = householdPlan();
    const input = { deceased: "primary", deathAge: 70 } as const;
    const high = computeSurvivorCase(plan, { ...input, spendingRatio: 1 })!;
    const low = computeSurvivorCase(plan, { ...input, spendingRatio: 0.4 })!;
    expect(low.requiredPot).toBeLessThan(high.requiredPot);
  });

  it("reports survivor start age and years from the deceased's death age", () => {
    const plan = householdPlan();
    const primary = computeSurvivorCase(plan, {
      deceased: "primary",
      deathAge: 80,
    })!;
    // Primary is 60 and the partner 58, so the partner is 79 in the primary's 81st year.
    expect(primary.survivorStartAge).toBe(79);
    expect(primary.survivorYears).toBe(90 - primary.survivorStartAge + 1);
    const partner = computeSurvivorCase(plan, {
      deceased: "partner",
      deathAge: 80,
    })!;
    // Partner is 58 now; 80 is 22 years away, when the primary is 82; alone from 83.
    expect(partner.survivorStartAge).toBe(83);
    expect(partner.survivorYears).toBe(8);
  });

  it("reports no survivor years when the survivor's plan ends first", () => {
    const plan = householdPlan();
    plan.profile.planningAge = 80;
    const r = computeSurvivorCase(plan, { deceased: "partner", deathAge: 90 })!;
    expect(r.survivorYears).toBe(0);
    expect(r.firstSurvivorYear).toBeNull();
  });

  it("transfers the higher State Pension to the survivor as a top-up", () => {
    const plan = householdPlan();
    // Primary (12k) dies; partner (6k own) inherits the difference.
    const r = computeSurvivorCase(plan, { deceased: "primary", deathAge: 80 })!;
    const first = r.firstSurvivorYear!;
    expect(first.inheritedTopUp).toBeGreaterThan(0);
    expect(first.benefits).toBeGreaterThan(first.inheritedTopUp);
    // Benefits the survivor receives match the household projection (today's money).
    const scenario = applySurvivorScenario(plan, {
      deceased: "primary",
      deathAge: 80,
      spendingRatio: 0.7,
    });
    const point = projectHousehold(scenario).find((p) => p.age === 81)!;
    const deflator = (1 + plan.assumptions.inflationRate) ** (81 - 60);
    expect(first.benefits).toBeCloseTo(point.benefits / deflator, 0);
  });

  it("gives no top-up when the survivor already has the higher State Pension", () => {
    const plan = householdPlan();
    const r = computeSurvivorCase(plan, { deceased: "partner", deathAge: 80 })!;
    expect(r.firstSurvivorYear!.inheritedTopUp).toBe(0);
  });

  it("applies the spending ratio to the first survivor year", () => {
    const plan = householdPlan();
    const r = computeSurvivorCase(plan, {
      deceased: "primary",
      deathAge: 80,
      spendingRatio: 0.5,
    })!;
    expect(r.firstSurvivorYear!.spending).toBeCloseTo(25_000, 0);
  });

  it("taxes the survivor as a single filer only when they are a US person", () => {
    const uk = computeSurvivorCase(householdPlan(), {
      deceased: "primary",
      deathAge: 80,
    })!;
    expect(uk.firstSurvivorYear!.tax!.usFilingStatus).toBe("none");
    expect(uk.firstSurvivorYear!.tax!.usTax).toBe(0);
    expect(uk.firstSurvivorYear!.tax!.ukTax).toBeGreaterThan(0);

    const us = computeSurvivorCase(householdPlan({ usPerson: true }), {
      deceased: "primary",
      deathAge: 80,
    })!;
    expect(us.firstSurvivorYear!.tax!.usFilingStatus).toBe("single");
    expect(us.usesUnverifiedFigures).toBe(true);
    expect(us.taxYearLabel).toContain("US");
    expect(uk.taxYearLabel).not.toContain("US");
  });

  it("skips survivor tax while the survivor is still working", () => {
    const plan = householdPlan();
    plan.household!.partner.retirementAge = 80;
    plan.household!.partner.planningAge = 95;
    const r = computeSurvivorCase(plan, { deceased: "primary", deathAge: 61 })!;
    expect(r.firstSurvivorYear!.tax).toBeNull();
  });

  it("solves after tax, needing a larger pot than before tax", () => {
    const plan = householdPlan({ usPerson: true });
    const input = { deceased: "partner", deathAge: 80 } as const;
    const pre = computeSurvivorCase(plan, input)!;
    const post = computeSurvivorCase(plan, input, { taxAware: true })!;
    expect(post.afterTax).toBe(true);
    expect(post.requiredPot).toBeGreaterThan(pre.requiredPot);
  });

  it("reports the gap between the projected balance and the survivor number", () => {
    const plan = householdPlan();
    const rich = computeSurvivorCase(plan, {
      deceased: "primary",
      deathAge: 80,
    })!;
    expect(rich.projected).not.toBeNull();
    expect(rich.difference).toBeCloseTo(rich.projected! - rich.requiredPot, 6);
    plan.accounts = [account("big", "uk-sipp", 50_000_000)];
    const flush = computeSurvivorCase(plan, {
      deceased: "primary",
      deathAge: 80,
    })!;
    expect(flush.difference!).toBeGreaterThan(0);
  });

  it("converts to the reporting currency when it is USD", () => {
    const plan = householdPlan();
    const gbp = computeSurvivorCase(plan, {
      deceased: "primary",
      deathAge: 80,
    })!;
    plan.profile.reportingCurrency = "USD";
    const usd = computeSurvivorCase(plan, {
      deceased: "primary",
      deathAge: 80,
    })!;
    const rate = plan.assumptions.gbpPerUsd;
    expect(usd.firstSurvivorYear!.spending).toBeCloseTo(
      gbp.firstSurvivorYear!.spending / rate,
      0,
    );
  });
});

describe("solveSingleFilerYear", () => {
  const sippOnly = [{ wrapper: "sipp" as const, weight: 500_000 }];

  it("needs no withdrawal when benefits cover spending below the allowance", () => {
    const r = solveSingleFilerYear({
      spendingToday: 10_000,
      statePension: 11_000,
      socialSecurity: 0,
      otherBenefits: 0,
      age: 70,
      usPerson: false,
      usdPerGbp: 1.25,
      buckets: sippOnly,
    });
    expect(r.grossWithdrawal).toBe(0);
    expect(r.grossUpFactor).toBe(1);
    expect(r.totalTax).toBe(0);
  });

  it("grosses withdrawals up so spending is met after tax", () => {
    const r = solveSingleFilerYear({
      spendingToday: 50_000,
      statePension: 10_000,
      socialSecurity: 0,
      otherBenefits: 0,
      age: 70,
      usPerson: false,
      usdPerGbp: 1.25,
      buckets: sippOnly,
    });
    expect(r.grossWithdrawal).toBeGreaterThan(40_000);
    expect(r.ukTax).toBeGreaterThan(0);
    expect(r.grossUpFactor).toBeGreaterThan(1);
    expect(10_000 + r.grossWithdrawal - r.totalTax).toBeCloseTo(50_000, 0);
  });

  it("treats the whole withdrawal as pension income when there are no balances", () => {
    const r = solveSingleFilerYear({
      spendingToday: 30_000,
      statePension: 0,
      socialSecurity: 0,
      otherBenefits: 0,
      age: 70,
      usPerson: false,
      usdPerGbp: 1.25,
      buckets: [],
    });
    expect(r.grossWithdrawal).toBeGreaterThan(30_000);
  });

  it("ignores untaxed accounts and falls back to 1:1 for an unusable rate", () => {
    const r = solveSingleFilerYear({
      spendingToday: 20_000,
      statePension: 0,
      socialSecurity: 0,
      otherBenefits: 0,
      age: 70,
      usPerson: true,
      usdPerGbp: Number.NaN,
      buckets: [
        { wrapper: "untaxed", weight: 100_000 },
        { wrapper: "gia", weight: 100_000 },
      ],
    });
    expect(r.grossWithdrawal).toBeGreaterThan(0);
    expect(r.usesUnverifiedFigures).toBe(true);
  });
});
