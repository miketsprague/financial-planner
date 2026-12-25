import { describe, it, expect } from "vitest";
import { solveRequiredPortfolio } from "./required-portfolio";
import { createExamplePlan } from "./example-plan";
import { resolveFlag } from "./feature-flags";
import type { Plan } from "@/types";

function plan(overrides: Partial<Plan["assumptions"]> = {}): Plan {
  const p = createExamplePlan();
  return {
    ...p,
    benefits: [],
    goals: [],
    assumptions: { ...p.assumptions, ...overrides },
  };
}

describe("solveRequiredPortfolio", () => {
  it("is deterministic for the same seed", () => {
    expect(solveRequiredPortfolio(plan())).toEqual(
      solveRequiredPortfolio(plan()),
    );
  });

  it("reaches the threshold and is minimal within tolerance", () => {
    const r = solveRequiredPortfolio(plan(), { threshold: 0.9 });
    expect(r).not.toBeNull();
    expect(r!.successProbability).toBeGreaterThanOrEqual(0.9);
    const lower = solveRequiredPortfolio(plan(), { threshold: 0.5 });
    expect(lower!.requiredPot).toBeLessThan(r!.requiredPot);
  });

  it("with zero volatility needs roughly the present value of spending", () => {
    const p = plan({ returnVolatility: 0, inflationRate: 0 });
    const r = solveRequiredPortfolio(p)!;
    const spend = p.cashFlow.retirementSpending.amount;
    const years = p.profile.planningAge - p.profile.retirementAge + 1;
    expect(r.requiredPot).toBeGreaterThan(spend * 10);
    expect(r.requiredPot).toBeLessThan(spend * years);
    expect(r.successProbability).toBe(1);
  });

  it("returns 4% and 3.5% cross-checks from spending net of benefits", () => {
    const p = plan({ inflationRate: 0 });
    const r = solveRequiredPortfolio(p)!;
    expect(r.rule4Percent).toBeCloseTo(34000 / 0.04, 6);
    expect(r.rule3_5Percent).toBeCloseTo(34000 / 0.035, 6);
    const withBenefit = solveRequiredPortfolio({
      ...p,
      benefits: [
        {
          id: "b",
          name: "State pension",
          kind: "uk-state-pension",
          startAge: p.profile.retirementAge,
          annualAmount: 10000,
          currency: "GBP",
          growthRate: 0,
          enabled: true,
        } as Plan["benefits"][number],
      ],
    })!;
    expect(withBenefit.rule4Percent).toBeCloseTo(24000 / 0.04, 6);
    expect(withBenefit.requiredPot).toBeLessThan(r.requiredPot);
  });

  it("returns null for invalid plans and thresholds", () => {
    const p = plan();
    expect(
      solveRequiredPortfolio({
        ...p,
        profile: { ...p.profile, retirementAge: 20 },
      }),
    ).toBeNull();
    expect(solveRequiredPortfolio(p, { threshold: 1 })).toBeNull();
    expect(solveRequiredPortfolio(p, { threshold: 0 })).toBeNull();
  });

  it("handles no accounts and zero balances", () => {
    const p = plan();
    expect(solveRequiredPortfolio({ ...p, accounts: [] })).not.toBeNull();
    expect(
      solveRequiredPortfolio({
        ...p,
        accounts: p.accounts.map((a) => ({ ...a, balance: 0 })),
      }),
    ).not.toBeNull();
  });

  it("returns null when the threshold is unreachable", () => {
    const p = plan({ returnVolatility: 0, inflationRate: 0 });
    p.accounts = p.accounts.map((a) => ({ ...a, expectedReturn: -1 }));
    p.cashFlow.retirementSpending.amount = 1e13;
    expect(solveRequiredPortfolio(p)).toBeNull();
  });
});

describe("solveRequiredPortfolio withdrawalGrossUp", () => {
  it("raises the required pot and rule-of-thumb figures when withdrawals are grossed up", () => {
    const base = solveRequiredPortfolio(plan())!;
    const grossed = solveRequiredPortfolio(plan(), {
      withdrawalGrossUp: 1.25,
    })!;
    expect(grossed.requiredPot).toBeGreaterThan(base.requiredPot);
    expect(grossed.rule4Percent).toBeCloseTo(base.rule4Percent * 1.25, 6);
  });

  it("ignores gross-ups of 1 or below and non-finite values", () => {
    const base = solveRequiredPortfolio(plan())!;
    for (const g of [1, 0.5, Number.NaN]) {
      expect(solveRequiredPortfolio(plan(), { withdrawalGrossUp: g })).toEqual(
        base,
      );
    }
  });
});

describe("resolveFlag", () => {
  it("is off by default and on only for exact 'true'", () => {
    expect(resolveFlag(undefined, null)).toBe(false);
    expect(resolveFlag("1", "yes")).toBe(false);
    expect(resolveFlag("true", null)).toBe(true);
    expect(resolveFlag(undefined, "true")).toBe(true);
  });
});
