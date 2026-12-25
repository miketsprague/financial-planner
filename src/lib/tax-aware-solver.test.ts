import { describe, it, expect } from "vitest";
import { solveTaxAwareRequiredPortfolio } from "./tax-aware-solver";
import { solveRequiredPortfolio } from "./required-portfolio";
import { createExamplePlan } from "./example-plan";
import { createSoloHousehold } from "./household";
import { setPrimaryUsPerson } from "./household-edit";
import type { Account, AccountType, Plan } from "@/types";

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

function base(accounts: Account[], spending = 40_000): Plan {
  const p = createExamplePlan();
  return {
    ...p,
    profile: {
      ...p.profile,
      currentAge: 55,
      retirementAge: 60,
      planningAge: 85,
      isUsPerson: false,
    },
    cashFlow: {
      ...p.cashFlow,
      retirementSpending: { amount: spending, currency: "GBP" },
    },
    household: createSoloHousehold({ isUsPerson: false }),
    accounts,
    goals: [],
    benefits: [],
    assumptions: { ...p.assumptions, simulationRuns: 500 },
  };
}

function household(plan: Plan, election?: "auto" | "mfj" | "mfs"): Plan {
  return {
    ...plan,
    household: {
      primaryIsUsPerson: true,
      filingElection: election,
      primaryEmployment: "employed",
      survivorSpendingRatio: 0.7,
      jointAccounts: [],
      partner: {
        name: "Partner",
        isUsPerson: false,
        currentAge: 55,
        retirementAge: 60,
        planningAge: 85,
        employment: "employed",
        takeHomeIncome: { amount: 20_000, currency: "GBP" },
        accounts: [account("p-sipp", "uk-sipp", 300_000)],
        benefits: [],
      },
    },
  };
}

describe("solveTaxAwareRequiredPortfolio", () => {
  it("needs a larger pot than the pre-tax solve for taxable pensions", () => {
    const plan = base([account("sipp", "uk-sipp", 400_000)]);
    const r = solveTaxAwareRequiredPortfolio(plan)!;
    expect(r.grossUpFactor).toBeGreaterThan(1);
    expect(r.requiredPot).toBeGreaterThan(r.preTaxRequiredPot);
    expect(r.preTaxRequiredPot).toBe(solveRequiredPortfolio(plan)!.requiredPot);
    expect(r.firstYear.grossWithdrawal).toBeGreaterThan(
      r.firstYear.netSpending,
    );
    expect(r.firstYear.totalTax).toBeCloseTo(
      r.firstYear.grossWithdrawal - r.firstYear.netSpending,
      0,
    );
    expect(r.filing.applied).toBe("none");
  });

  it("adds no tax drag for untaxed ISA and cash savings", () => {
    const plan = base([
      account("isa", "uk-isa", 300_000),
      account("cash", "cash", 100_000),
    ]);
    const r = solveTaxAwareRequiredPortfolio(plan)!;
    expect(r.grossUpFactor).toBe(1);
    expect(r.requiredPot).toBeCloseTo(r.preTaxRequiredPot, 6);
  });

  it("treats state pension as taxed income and withdraws only the shortfall", () => {
    const plan = base([account("isa", "uk-isa", 300_000)]);
    plan.benefits = [
      {
        id: "sp",
        name: "SP",
        kind: "uk-state-pension",
        enabled: true,
        startAge: 60,
        annualAmount: 12_000,
        currency: "GBP",
        growthRate: 0,
      },
    ];
    const r = solveTaxAwareRequiredPortfolio(plan)!;
    expect(r.firstYear.stateBenefitsGross).toBeGreaterThan(0);
    expect(r.firstYear.grossWithdrawal).toBeCloseTo(
      r.firstYear.netSpending - r.firstYear.stateBenefitsGross,
      4,
    );
  });

  it("falls back to pension-style taxation when there are no balances", () => {
    const r = solveTaxAwareRequiredPortfolio(base([]))!;
    expect(r.grossUpFactor).toBeGreaterThan(1);
  });

  it("needs a smaller pot for a smaller tax bill", () => {
    const small = solveTaxAwareRequiredPortfolio(
      base([account("sipp", "uk-sipp", 400_000)], 20_000),
    )!;
    expect(small.grossUpFactor).toBeLessThan(
      solveTaxAwareRequiredPortfolio(
        base([account("sipp", "uk-sipp", 400_000)], 80_000),
      )!.grossUpFactor,
    );
  });

  it("applies the requested MFJ or MFS election and reports both residuals", () => {
    const plan = base([account("k", "us-401k", 500_000, "USD")], 60_000);
    const mfj = solveTaxAwareRequiredPortfolio(household(plan, "mfj"))!;
    const mfs = solveTaxAwareRequiredPortfolio(household(plan, "mfs"))!;
    expect(mfj.filing.applied).toBe("mfj");
    expect(mfs.filing.applied).toBe("mfs");
    expect(mfj.filing.mfjResidualUs).not.toBeNull();
    expect(mfj.filing.mfsResidualUs).not.toBeNull();
    expect(mfs.usesUnverifiedFigures).toBe(true);
  });

  it("auto picks the status with the lower residual US tax", () => {
    const plan = base(
      [
        account("k", "us-401k", 500_000, "USD"),
        account("g", "us-taxable-brokerage", 200_000, "USD"),
      ],
      60_000,
    );
    const auto = solveTaxAwareRequiredPortfolio(household(plan, "auto"))!;
    const { mfjResidualUs, mfsResidualUs, applied } = auto.filing;
    expect(applied).toBe(mfsResidualUs! < mfjResidualUs! ? "mfs" : "mfj");
    const defaulted = solveTaxAwareRequiredPortfolio(household(plan))!;
    expect(defaulted.filing.requested).toBe("auto");
  });

  it("applies no US tax when no household member is a US person", () => {
    const plan = household(base([account("k", "us-401k", 500_000, "USD")]));
    plan.household.primaryIsUsPerson = false;
    const r = solveTaxAwareRequiredPortfolio(plan)!;
    expect(r.filing.applied).toBe("none");
    expect(r.filing.requested).toBe("none");
    expect(r.firstYear.usResidualTax).toBe(0);
    expect(r.taxYearLabel).toBe("UK 2026/27");
  });

  it("flags unverified figures from the tables it actually uses", () => {
    const r = solveTaxAwareRequiredPortfolio(
      household(base([account("sipp", "uk-sipp", 400_000)])),
    )!;
    expect(r.usesUnverifiedFigures).toBe(true);
    expect(r.weakestStatus).toBe("unverified");
    expect(r.taxYearLabel).toBe("UK 2026/27 · US 2026");
    expect(r.assumptions.length).toBeGreaterThan(0);
    const isaOnly = solveTaxAwareRequiredPortfolio(
      base([account("isa", "uk-isa", 400_000)]),
    )!;
    expect(isaOnly.weakestStatus).toBe("verified");
    expect(isaOnly.usesUnverifiedFigures).toBe(false);
  });

  it("reports amounts in the reporting currency", () => {
    const gbp = base([account("sipp", "uk-sipp", 400_000)]);
    const usd: Plan = {
      ...gbp,
      profile: { ...gbp.profile, reportingCurrency: "USD" },
      cashFlow: {
        ...gbp.cashFlow,
        retirementSpending: { amount: 40_000, currency: "GBP" },
      },
    };
    const r = solveTaxAwareRequiredPortfolio(usd)!;
    expect(r.firstYear.netSpending).toBeCloseTo(
      40_000 / usd.assumptions.gbpPerUsd,
      4,
    );
  });

  it("returns null for an invalid plan or household", () => {
    const bad = base([]);
    bad.profile.retirementAge = 10;
    expect(solveTaxAwareRequiredPortfolio(bad)).toBeNull();
    const badHousehold = household(base([]));
    badHousehold.household.partner!.planningAge = 1;
    expect(solveTaxAwareRequiredPortfolio(badHousehold)).toBeNull();
  });

  it("applies US tax for a US person in a household of one", () => {
    const plan = setPrimaryUsPerson(
      base([account("sipp", "uk-sipp", 400_000)]),
      true,
    );
    expect(plan.household.partner).toBeUndefined();
    expect(solveTaxAwareRequiredPortfolio(plan)!.filing.applied).not.toBe(
      "none",
    );
  });
});
