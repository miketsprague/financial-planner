import { describe, it, expect } from "vitest";
import type {
  BuyHomeEvent,
  Home,
  Mortgage,
  Plan,
  SellHomeEvent,
} from "@/types";
import { createExamplePlan } from "./example-plan";
import {
  computeHouseholdAnnualSavings,
  createSoloHousehold,
  householdRetirementInputs,
  projectHousehold,
} from "./household";
import {
  calculateStampDuty,
  homeEventWarnings,
  simulateHome,
  type Convert,
} from "./home";
import { runMonteCarloSimulation } from "./monte-carlo";
import { solveTaxAwareRequiredPortfolio } from "./tax-aware-solver";

const identity: Convert = (amount) => amount;

const flatMortgage: Mortgage = {
  balance: 400_000,
  annualRate: 0.045,
  termYears: 25,
  repayment: "repayment",
};
const flat: Home = {
  name: "London flat",
  value: 750_000,
  currency: "GBP",
  growthRate: 0.02,
  mortgage: flatMortgage,
};
const sell: SellHomeEvent = {
  id: "sell",
  kind: "sell-home",
  name: "Sell the flat",
  age: 45,
  sellingCostRate: 0.02,
};
const buy: BuyHomeEvent = {
  id: "buy",
  kind: "buy-home",
  name: "Buy in the country",
  age: 45,
  currency: "GBP",
  price: 1_000_000,
  purchaseCosts: 5_000,
  growthRate: 0.01,
  annualRunningCostChange: 0,
  mortgage: { ...flatMortgage, balance: 500_000 },
};

/** Owner's worked example, with inflation and volatility off so every figure is in plain pounds. */
function fixturePlan(overrides: Partial<Plan> = {}): Plan {
  const example = createExamplePlan();
  return {
    ...example,
    profile: {
      currentAge: 40,
      retirementAge: 60,
      planningAge: 90,
      yearsUKResident: 20,
      reportingCurrency: "GBP",
    },
    household: createSoloHousehold({ isUsPerson: false }),
    cashFlow: {
      takeHomeIncome: { amount: 90_000, currency: "GBP" },
      currentSpending: { amount: 40_000, currency: "GBP" },
      retirementSpending: { amount: 30_000, currency: "GBP" },
    },
    accounts: [
      {
        id: "cash",
        name: "Cash",
        type: "cash",
        currency: "GBP",
        balance: 100_000,
        annualContribution: 0,
        expectedReturn: 0.02,
      },
      {
        id: "isa",
        name: "ISA",
        type: "uk-isa",
        currency: "GBP",
        balance: 150_000,
        annualContribution: 10_000,
        expectedReturn: 0.05,
      },
    ],
    goals: [],
    benefits: [],
    assumptions: {
      ...example.assumptions,
      inflationRate: 0,
      returnVolatility: 0,
      simulationRuns: 500,
    },
    home: flat,
    lifeEvents: [sell, buy],
    ...overrides,
  };
}

const years = (plan: Plan, lastAge = 90) =>
  simulateHome(plan, identity, 60, lastAge).years;

describe("calculateStampDuty (England/NI standard rates from 1 April 2025)", () => {
  it.each([
    [0, 0],
    [125_000, 0],
    [250_000, 2_500],
    [925_000, 36_250],
    [1_000_000, 43_750],
    [1_500_000, 93_750],
    [2_000_000, 153_750],
  ])("charges £%i of stamp duty as £%i", (price, expected) => {
    expect(calculateStampDuty(price)).toBeCloseTo(expected, 6);
  });

  it("charges nothing for a missing or negative price", () => {
    expect(calculateStampDuty(Number.NaN)).toBe(0);
    expect(calculateStampDuty(-5)).toBe(0);
  });
});

describe("worked example: sell a £750k London flat with a £400k mortgage and buy a £1m country house in 5 years", () => {
  it("pays £2,223.33 a month (£26,679.96 a year) on the repayment mortgage", () => {
    expect(years(fixturePlan()).get(40)?.outgo).toBeCloseTo(26_679.96, 1);
  });

  it("owes £351,431.61 after the 60 payments made before the move", () => {
    const plan = fixturePlan({ lifeEvents: [] });
    expect(years(plan).get(44)?.mortgageBalance).toBeCloseTo(351_431.61, 1);
  });

  it("nets £460,067.78 from the sale and spends £548,750 on the purchase, so £88,682.22 comes from the pot", () => {
    // £750,000 × 1.02^5 = £828,060.60; less 2% costs = £811,499.39; less £351,431.61 owed.
    // Buy: £1,000,000 + £43,750 SDLT + £5,000 costs − £500,000 mortgage = £548,750.
    const year = years(fixturePlan()).get(45);
    expect(year?.lump).toBeCloseTo(-88_682.22, 0);
    expect(year?.events).toEqual(["Sell the flat", "Buy in the country"]);
  });

  it("needs £588,682.22 from the pot when the purchase has no new mortgage", () => {
    const noMortgage = { ...buy, mortgage: undefined };
    const year = years(fixturePlan({ lifeEvents: [sell, noMortgage] })).get(45);
    expect(year?.lump).toBeCloseTo(-588_682.22, 0);
  });

  it("pays £2,779.16 a month on the new £500k mortgage from the move onward", () => {
    const year = years(fixturePlan()).get(45);
    // The old mortgage stops with the sale; the new one starts the same year.
    expect(year?.outgo).toBeCloseTo(33_349.95, 1);
    // Balance after the first 12 payments: £500,000 → £488,923.45.
    expect(year?.mortgageBalance).toBeCloseTo(488_923.45, 1);
  });

  it("takes the shortfall from the investable pot in the projection and counts the new mortgage as spending", () => {
    const withMove = projectHousehold(fixturePlan());
    const without = projectHousehold(fixturePlan({ lifeEvents: [] }));
    const at = (points: typeof withMove, age: number) =>
      points.find((p) => p.age === age)!;
    expect(at(withMove, 45).homeEvents).toBeCloseTo(-88_682.22, 0);
    expect(at(without, 45).homeEvents).toBeUndefined();
    expect(at(withMove, 45).spending).toBeCloseTo(40_000 + 33_349.95, 1);
    expect(at(withMove, 45).closingBalance).toBeLessThan(
      at(without, 45).closingBalance,
    );
  });

  it("raises the pot needed and lowers the chance of success versus staying put", () => {
    const withMove = fixturePlan();
    const stay = fixturePlan({ lifeEvents: [] });
    const needWith = solveTaxAwareRequiredPortfolio(withMove)!.requiredPot;
    const needStay = solveTaxAwareRequiredPortfolio(stay)!.requiredPot;
    // The larger new mortgage is still being paid in retirement, on top of spending.
    expect(needWith).toBeGreaterThan(needStay);
    expect(
      runMonteCarloSimulation(withMove).successProbability,
    ).toBeLessThanOrEqual(runMonteCarloSimulation(stay).successProbability);
  });
});

describe("home value and mortgage", () => {
  it("excludes home equity from the investable pot", () => {
    const withHome = projectHousehold(fixturePlan({ lifeEvents: [] }));
    const noHome = projectHousehold(
      fixturePlan({ lifeEvents: [], home: undefined }),
    );
    expect(withHome[0].openingBalance).toBe(noHome[0].openingBalance);
  });

  it("counts mortgage payments as spending until the term ends, then stops", () => {
    const plan = fixturePlan({
      lifeEvents: [],
      home: { ...flat, mortgage: { ...flatMortgage, termYears: 3 } },
    });
    const y = years(plan);
    expect(y.get(40)?.outgo).toBeGreaterThan(0);
    expect(y.get(42)?.outgo).toBeGreaterThan(0);
    expect(y.get(43)?.outgo).toBe(0);
    expect(y.get(42)?.mortgageBalance).toBe(0);
  });

  it("keeps an interest-only balance until the term ends and then repays it from the pot", () => {
    const plan = fixturePlan({
      lifeEvents: [],
      home: {
        ...flat,
        mortgage: {
          balance: 200_000,
          annualRate: 0.06,
          termYears: 2,
          repayment: "interest-only",
        },
      },
    });
    const y = years(plan);
    expect(y.get(40)?.outgo).toBeCloseTo(12_000, 6);
    expect(y.get(40)?.mortgageBalance).toBe(200_000);
    expect(y.get(41)?.lump).toBeCloseTo(-200_000, 6);
    expect(y.get(41)?.mortgageBalance).toBe(0);
  });

  it("handles a zero-rate mortgage and ignores a zero or invalid balance", () => {
    const zero = years(
      fixturePlan({
        lifeEvents: [],
        home: {
          ...flat,
          mortgage: { ...flatMortgage, annualRate: 0, termYears: 10 },
        },
      }),
    );
    expect(zero.get(40)?.outgo).toBeCloseTo(40_000, 6);
    const none = years(
      fixturePlan({
        lifeEvents: [],
        home: { ...flat, mortgage: { ...flatMortgage, balance: 0 } },
      }),
    );
    expect(none.get(40)?.outgo).toBe(0);
  });

  it("grows the home at its real growth rate on top of inflation", () => {
    const plan = fixturePlan({ lifeEvents: [] });
    plan.assumptions.inflationRate = 0.03;
    plan.home = { ...flat, mortgage: undefined };
    expect(years(plan).get(45)?.homeValue).toBeCloseTo(
      750_000 * Math.pow(1.02 * 1.03, 5),
      4,
    );
  });

  it("inflates purchase amounts in today's money to the event date", () => {
    const plan = fixturePlan({
      lifeEvents: [{ ...buy, mortgage: undefined, purchaseCosts: 0 }],
      home: undefined,
    });
    plan.assumptions.inflationRate = 0.02;
    const price = 1_000_000 * Math.pow(1.02, 5);
    const expected = -(price + calculateStampDuty(price));
    expect(years(plan).get(45)?.lump).toBeCloseTo(expected, 4);
  });

  it("adds the running-cost change as spending from the purchase date", () => {
    const plan = fixturePlan({
      home: undefined,
      lifeEvents: [
        { ...buy, mortgage: undefined, annualRunningCostChange: 3_000 },
      ],
    });
    const y = years(plan);
    expect(y.get(44)?.outgo).toBe(0);
    expect(y.get(45)?.outgo).toBe(3_000);
    expect(y.get(60)?.outgo).toBe(3_000);
  });

  it("charges no stamp duty on a purchase priced in USD", () => {
    const plan = fixturePlan({
      home: undefined,
      lifeEvents: [
        { ...buy, currency: "USD", mortgage: undefined, purchaseCosts: 0 },
      ],
    });
    expect(
      simulateHome(
        plan,
        (a, c) => (c === "USD" ? a * 0.8 : a),
        60,
        50,
      ).years.get(45)?.lump,
    ).toBeCloseTo(-800_000, 6);
  });

  it("books negative equity as a cash cost of selling", () => {
    const plan = fixturePlan({
      home: { ...flat, value: 300_000 },
      lifeEvents: [{ ...sell, age: 40 }],
    });
    expect(years(plan).get(40)?.lump).toBeLessThan(0);
  });
});

describe("count home equity towards retirement", () => {
  it("releases the equity into the pot at retirement, net of 2% selling costs and the mortgage", () => {
    const plan = fixturePlan({
      lifeEvents: [],
      home: { ...flat, mortgage: undefined, countEquityAtRetirement: true },
    });
    const y = years(plan);
    expect(y.get(59)?.lump).toBe(0);
    expect(y.get(60)?.lump).toBeCloseTo(750_000 * Math.pow(1.02, 20) * 0.98, 4);
    expect(y.get(60)?.homeValue).toBe(0);
  });

  it("does nothing when the home was already sold", () => {
    const plan = fixturePlan({
      lifeEvents: [{ ...sell, age: 50 }],
      home: { ...flat, mortgage: undefined, countEquityAtRetirement: true },
    });
    expect(years(plan).get(60)?.lump).toBe(0);
  });
});

describe("event rules and warnings", () => {
  it("ignores a purchase made while a home is still owned and warns", () => {
    const plan = fixturePlan({ lifeEvents: [buy] });
    expect(homeEventWarnings(plan)).toEqual([
      { eventId: "buy", code: "buy-while-owning" },
    ]);
    expect(years(plan).get(45)?.lump).toBe(0);
  });

  it("ignores a sale when there is no home and warns", () => {
    const plan = fixturePlan({ home: undefined, lifeEvents: [sell] });
    expect(homeEventWarnings(plan)).toEqual([
      { eventId: "sell", code: "sell-without-home" },
    ]);
  });

  it("sells before buying when both fall in the same year, whatever the list order", () => {
    expect(homeEventWarnings(fixturePlan({ lifeEvents: [buy, sell] }))).toEqual(
      [],
    );
  });

  it("warns about events dated before the plan's current age and does not apply them", () => {
    const plan = fixturePlan({ lifeEvents: [{ ...sell, age: 30 }] });
    expect(homeEventWarnings(plan)).toEqual([
      { eventId: "sell", code: "in-the-past" },
    ]);
  });

  it("returns nothing for a plan without a home or events", () => {
    const plan = fixturePlan({ home: undefined, lifeEvents: undefined });
    expect(simulateHome(plan, identity, 60, 90).years.size).toBe(0);
  });
});

describe("household cash flow with a mortgage", () => {
  it("subtracts this year's mortgage payments from current annual savings", () => {
    const plan = fixturePlan({ lifeEvents: [] });
    const without = fixturePlan({ lifeEvents: [], home: undefined });
    expect(
      computeHouseholdAnnualSavings(without) -
        computeHouseholdAnnualSavings(plan),
    ).toBeCloseTo(26_679.96, 1);
  });

  it("includes the mortgage in the first retirement year's spending for the solver", () => {
    const plan = fixturePlan({
      lifeEvents: [],
      home: { ...flat, mortgage: { ...flatMortgage, termYears: 30 } },
    });
    const withMortgage = householdRetirementInputs(plan)!;
    const without = householdRetirementInputs(
      fixturePlan({ lifeEvents: [], home: undefined }),
    )!;
    expect(withMortgage.spendingToday).toBeGreaterThan(without.spendingToday);
  });
});
