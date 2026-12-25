import type {
  Account,
  Benefit,
  Household,
  HouseholdMember,
  Plan,
  ProjectionPoint,
  StoredPlan,
} from "@/types";
import {
  allocateCashFlow,
  benefitIncomeAtAge,
  groupGoalsByAge,
  inflationFactor,
  isValidProjectionProfile,
} from "./calculations";
import { convertToReportingCurrency, normalizeRate } from "./currency";
import { simulateHome } from "./home";

export const DEFAULT_SURVIVOR_SPENDING_RATIO = 0.7;

const STATE_BENEFIT_KINDS: Benefit["kind"][] = [
  "uk-state-pension",
  "us-social-security",
];

export type HouseholdProjectionPoint = ProjectionPoint & {
  /** Primary person's age (equals `age`). */
  primaryAge: number;
  partnerAge: number;
  primaryAlive: boolean;
  partnerAlive: boolean;
};

type Slot = { account: Account; owner: "primary" | "partner" | "joint" };

type HouseholdContext = {
  convert: (amount: number, currency: Account["currency"]) => number;
  offset: number;
  lastAge: number;
  slots: Slot[];
  primaryIncome: number;
  partnerIncome: number;
  yearState: (age: number) => HouseholdYearState;
};

type HouseholdYearState = {
  partnerAge: number;
  primaryAlive: boolean;
  partnerAlive: boolean;
  primaryRetired: boolean;
  partnerRetired: boolean;
  primaryWorking: boolean;
  partnerWorking: boolean;
  allRetired: boolean;
  survivorMode: boolean;
  /** Household spending for the year, nominal. */
  spending: number;
  /** Spending in today's money before inflation (survivor-scaled). */
  spendingToday: number;
  /** Nominal benefit income including survivor top-up. */
  benefitIncome: number;
  /** Nominal net goal cash flow (income minus expense). */
  goalNet: number;
  /** Nominal mortgage payments and home running-cost changes, counted as spending. */
  homeOutgo: number;
  /** Nominal net cash from home sales (positive) and purchases (negative). */
  homeLump: number;
};

/** A household of one, as every plan saved before households were universal behaves. */
export function createSoloHousehold(
  profile: Pick<Plan["profile"], "isUsPerson">,
): Household {
  return {
    filingElection: "auto",
    primaryIsUsPerson: profile.isUsPerson ?? false,
    primaryEmployment: "employed",
    jointAccounts: [],
    survivorSpendingRatio: DEFAULT_SURVIVOR_SPENDING_RATIO,
  };
}

/** Upgrades a plan saved before every plan was a household; plans that already have one are unchanged. */
export function normalizePlan(plan: StoredPlan): Plan {
  return plan.household
    ? (plan as Plan)
    : { ...plan, household: createSoloHousehold(plan.profile) };
}

/**
 * Stand-in for the missing partner of a household of one: same ages as the primary, no income,
 * accounts or benefits, so the two-person engine yields exactly the single-person numbers.
 */
function absentPartner(plan: Plan): HouseholdMember {
  const { profile, cashFlow } = plan;
  return {
    name: "",
    currentAge: profile.currentAge,
    retirementAge: profile.retirementAge,
    planningAge: profile.planningAge,
    employment: "not-working",
    takeHomeIncome: { ...cashFlow.takeHomeIncome, amount: 0 },
    accounts: [],
    benefits: [],
  };
}

const isNotWorking = (status: Household["primaryEmployment"]) =>
  status === "retired" || status === "not-working";

function createContext(plan: Plan): HouseholdContext | null {
  const { household, profile, cashFlow, assumptions } = plan;
  const partner = household.partner ?? absentPartner(plan);
  if (!isValidProjectionProfile(profile) || !isValidProjectionProfile(partner))
    return null;

  const currency = profile.reportingCurrency;
  const convert = (amount: number, c: Account["currency"]) =>
    convertToReportingCurrency(amount, c, currency, assumptions.gbpPerUsd);

  const ratio = normalizeRate(household.survivorSpendingRatio, 0, 1);
  const offset = partner.currentAge - profile.currentAge;

  const slots: Slot[] = [
    ...plan.accounts.map((account) => ({ account, owner: "primary" as const })),
    ...partner.accounts.map((account) => ({
      account,
      owner: "partner" as const,
    })),
    ...household.jointAccounts.map((account) => ({
      account,
      owner: "joint" as const,
    })),
  ];

  const primaryIncome = isNotWorking(household.primaryEmployment)
    ? 0
    : convert(cashFlow.takeHomeIncome.amount, cashFlow.takeHomeIncome.currency);
  const partnerIncome = isNotWorking(partner.employment)
    ? 0
    : convert(partner.takeHomeIncome.amount, partner.takeHomeIncome.currency);

  const currentSpending = convert(
    cashFlow.currentSpending.amount,
    cashFlow.currentSpending.currency,
  );
  const retirementSpending = convert(
    cashFlow.retirementSpending.amount,
    cashFlow.retirementSpending.currency,
  );
  const goalsByAge = groupGoalsByAge(plan.goals, convert);
  const lastAge = Math.max(profile.planningAge, partner.planningAge - offset);
  const homeYears = simulateHome(
    plan,
    convert,
    householdRetirementAge(plan),
    lastAge,
  ).years;

  const yearState = (age: number): HouseholdYearState => {
    const partnerAge = age + offset;
    const primaryAlive = age <= profile.planningAge;
    const partnerAlive = partnerAge <= partner.planningAge;
    const primaryRetired = age >= profile.retirementAge;
    const partnerRetired = partnerAge >= partner.retirementAge;
    const allRetired =
      (!primaryAlive || primaryRetired) && (!partnerAlive || partnerRetired);
    const survivorMode = !primaryAlive || !partnerAlive;

    const spendingToday =
      (allRetired ? retirementSpending : currentSpending) *
      (survivorMode ? ratio : 1);
    const spending =
      spendingToday *
      inflationFactor(assumptions.inflationRate, age - profile.currentAge);

    const primaryBenefits = primaryAlive
      ? benefitIncomeAtAge(plan.benefits, age, convert)
      : 0;
    const partnerBenefits = partnerAlive
      ? benefitIncomeAtAge(partner.benefits, partnerAge, convert)
      : 0;
    let benefitIncome = primaryBenefits + partnerBenefits;
    if (survivorMode && (primaryAlive || partnerAlive)) {
      const survivorBenefits = primaryAlive ? plan.benefits : partner.benefits;
      const deceasedBenefits = primaryAlive ? partner.benefits : plan.benefits;
      const survivorAge = primaryAlive ? age : partnerAge;
      const deceasedLastAge = primaryAlive
        ? partner.planningAge
        : profile.planningAge;
      const stateOnly = (bs: Benefit[]) =>
        bs.filter((b) => STATE_BENEFIT_KINDS.includes(b.kind));
      const own = benefitIncomeAtAge(
        stateOnly(survivorBenefits),
        survivorAge,
        convert,
      );
      const inherited = benefitIncomeAtAge(
        stateOnly(deceasedBenefits),
        deceasedLastAge,
        convert,
      );
      benefitIncome += Math.max(0, inherited - own);
    }

    const goal = goalsByAge.get(age) ?? { income: 0, expense: 0 };

    return {
      partnerAge,
      primaryAlive,
      partnerAlive,
      primaryRetired,
      partnerRetired,
      primaryWorking: primaryAlive && !primaryRetired,
      partnerWorking: partnerAlive && !partnerRetired,
      allRetired,
      survivorMode,
      spending,
      spendingToday,
      benefitIncome,
      goalNet: goal.income - goal.expense,
      homeOutgo: homeYears.get(age)?.outgo ?? 0,
      homeLump: homeYears.get(age)?.lump ?? 0,
    };
  };

  return {
    convert,
    offset,
    lastAge,
    slots,
    primaryIncome,
    partnerIncome,
    yearState,
  };
}

/**
 * Primary-age at which every person is retired: the later of the two
 * retirement ages, expressed in the primary person's age. Equals the
 * profile's retirement age for a household of one.
 */
export function householdRetirementAge(plan: Plan): number {
  const { household, profile } = plan;
  const { partner } = household;
  if (!partner) return profile.retirementAge;
  const offset = partner.currentAge - profile.currentAge;
  return Math.max(profile.retirementAge, partner.retirementAge - offset);
}

/** Whether every person in the household has a valid profile. */
export function isValidHousehold(plan: Plan): boolean {
  return createContext(plan) !== null;
}

/**
 * Deterministic annual projection for a household of one or two. Returns `[]`
 * when any profile is invalid.
 *
 * Rules:
 * - Each person earns take-home income until their own retirement age and has
 *   their own accounts and benefits; joint accounts contribute while either works.
 * - Account balances are pooled: when a person dies their accounts pass to the
 *   survivor, and the deceased's contributions, income and benefits stop.
 * - Household spending uses the retirement figure once every living person is
 *   retired, and is scaled by `survivorSpendingRatio` after the first death.
 * - A surviving person receives the higher of their own and the deceased's
 *   state benefits (as at the deceased's last year); other benefits do not transfer.
 * - Plan goals are shared by the household and keyed by the primary person's age.
 */
export function projectHousehold(plan: Plan): HouseholdProjectionPoint[] {
  return projectHouseholdWithReturnShock(plan);
}

/**
 * Household projection loop shared with Monte Carlo: `shockForAge` is called
 * once per primary-age year and added to every account's expected return.
 */
export function projectHouseholdWithReturnShock(
  plan: Plan,
  shockForAge: (age: number) => number = () => 0,
): HouseholdProjectionPoint[] {
  const ctx = createContext(plan);
  if (!ctx) return [];
  const { profile } = plan;
  const { convert, slots, lastAge } = ctx;

  let balances = slots.map((s) =>
    convert(s.account.balance, s.account.currency),
  );
  const points: HouseholdProjectionPoint[] = [];

  for (let age = profile.currentAge; age <= lastAge; age++) {
    const y = ctx.yearState(age);
    const shock = shockForAge(age);

    const growths = balances.map(
      (b, i) =>
        b *
        Math.max(
          -1,
          normalizeRate(slots[i].account.expectedReturn, -1, 1) + shock,
        ),
    );
    const postGrowth = balances.map((b, i) => b + growths[i]);

    const earnedIncome =
      (y.primaryWorking ? ctx.primaryIncome : 0) +
      (y.partnerWorking ? ctx.partnerIncome : 0);
    const anyoneAlive = y.primaryAlive || y.partnerAlive;
    const goalNet = anyoneAlive ? y.goalNet : 0;

    const netCashFlow =
      earnedIncome -
      y.spending -
      y.homeOutgo +
      y.benefitIncome +
      goalNet +
      y.homeLump;
    const contributing = slots.map((s) => {
      const working =
        s.owner === "primary"
          ? y.primaryWorking
          : s.owner === "partner"
            ? y.partnerWorking
            : y.primaryWorking || y.partnerWorking;
      return working
        ? convert(s.account.annualContribution, s.account.currency)
        : 0;
    });

    const { deltas, contributionApplied, shortfall } = allocateCashFlow({
      postGrowthBalances: postGrowth,
      isCashAccount: slots.map((s) => s.account.type === "cash"),
      requestedContributions: contributing,
      netCashFlow,
      allowContributions: y.primaryWorking || y.partnerWorking,
    });

    const closing = postGrowth.map((b, i) => Math.max(0, b + deltas[i]));
    points.push({
      age,
      phase: y.primaryRetired ? "retirement" : "accumulation",
      openingBalance: balances.reduce((a, b) => a + b, 0),
      contribution: contributionApplied,
      earnedIncome,
      spending: y.spending + y.homeOutgo,
      benefits: y.benefitIncome,
      goals: goalNet,
      ...(y.homeLump !== 0 && { homeEvents: y.homeLump }),
      investmentGrowth: growths.reduce((a, b) => a + b, 0),
      closingBalance: closing.reduce((a, b) => a + b, 0),
      shortfall,
      primaryAge: age,
      partnerAge: y.partnerAge,
      primaryAlive: y.primaryAlive,
      partnerAlive: y.partnerAlive,
    });
    balances = closing;
  }
  return points;
}

export type HouseholdRetirementInputs = {
  /** Primary-age at which everyone is retired. */
  startAge: number;
  /** Nominal net flows (benefits + goals − spending) from `startAge` to the last age. */
  netFlows: number[];
  /** Spending in today's money for the first retirement year, net of nothing. */
  spendingToday: number;
  /** Nominal benefit income in the first retirement year. */
  firstYearBenefits: number;
  /** Balance-weighted (or simple mean when empty) expected return across all accounts. */
  expectedReturn: number;
};

/** Inputs the required-portfolio solver needs from a household; `null` if invalid. */
export function householdRetirementInputs(
  plan: Plan,
): HouseholdRetirementInputs | null {
  const ctx = createContext(plan);
  if (!ctx) return null;
  const startAge = householdRetirementAge(plan);

  const netFlows: number[] = [];
  for (let age = startAge; age <= ctx.lastAge; age++) {
    const y = ctx.yearState(age);
    const goalNet = y.primaryAlive || y.partnerAlive ? y.goalNet : 0;
    netFlows.push(
      y.benefitIncome + goalNet + y.homeLump - y.spending - y.homeOutgo,
    );
  }
  const first = ctx.yearState(startAge);

  const balances = ctx.slots.map((s) =>
    ctx.convert(s.account.balance, s.account.currency),
  );
  const returns = ctx.slots.map((s) =>
    normalizeRate(s.account.expectedReturn, -1, 1),
  );
  const total = balances.reduce((a, b) => a + b, 0);
  let expectedReturn = 0;
  if (ctx.slots.length > 0) {
    expectedReturn =
      total > 0
        ? returns.reduce((a, r, i) => a + r * balances[i], 0) / total
        : returns.reduce((a, r) => a + r, 0) / returns.length;
  }

  return {
    startAge,
    netFlows,
    spendingToday:
      first.spendingToday +
      first.homeOutgo /
        inflationFactor(
          plan.assumptions.inflationRate,
          startAge - plan.profile.currentAge,
        ),
    firstYearBenefits: first.benefitIncome,
    expectedReturn,
  };
}

/** Household accounts in primary, partner, joint order. */
export function allAccounts(plan: Plan): Account[] {
  const { household } = plan;
  return [
    ...plan.accounts,
    ...(household.partner?.accounts ?? []),
    ...household.jointAccounts,
  ];
}

/** Current net worth across everyone's accounts, in the reporting currency. */
export function computeHouseholdNetWorth(plan: Plan): number {
  return allAccounts(plan).reduce(
    (sum, a) =>
      sum +
      convertToReportingCurrency(
        a.balance,
        a.currency,
        plan.profile.reportingCurrency,
        plan.assumptions.gbpPerUsd,
      ),
    0,
  );
}

/** Total planned annual contributions across everyone's accounts. */
export function computeHouseholdPlannedContributions(plan: Plan): number {
  return allAccounts(plan).reduce(
    (sum, a) =>
      sum +
      convertToReportingCurrency(
        a.annualContribution,
        a.currency,
        plan.profile.reportingCurrency,
        plan.assumptions.gbpPerUsd,
      ),
    0,
  );
}

/** Current household surplus: both people's take-home income minus household spending. */
export function computeHouseholdAnnualSavings(plan: Plan): number {
  const { household, cashFlow, profile, assumptions } = plan;
  const convert = (m: { amount: number; currency: Account["currency"] }) =>
    convertToReportingCurrency(
      m.amount,
      m.currency,
      profile.reportingCurrency,
      assumptions.gbpPerUsd,
    );
  const primary = isNotWorking(household.primaryEmployment)
    ? 0
    : convert(cashFlow.takeHomeIncome);
  const { partner: member } = household;
  const partner =
    member && !isNotWorking(member.employment)
      ? convert(member.takeHomeIncome)
      : 0;
  const mortgagePayments =
    simulateHome(
      plan,
      (amount, currency) =>
        convertToReportingCurrency(
          amount,
          currency,
          profile.reportingCurrency,
          assumptions.gbpPerUsd,
        ),
      Infinity,
      profile.currentAge,
    ).years.get(profile.currentAge)?.outgo ?? 0;
  return (
    primary + partner - convert(cashFlow.currentSpending) - mortgagePayments
  );
}

/** Whether the primary person is a US person; the household record wins once one exists. */
export function isPrimaryUsPerson(plan: Plan): boolean {
  return plan.household.primaryIsUsPerson ?? plan.profile.isUsPerson ?? false;
}

/** Whether anyone in the plan is a US person. */
export function hasUsPerson(plan: Plan): boolean {
  return isPrimaryUsPerson(plan) || plan.household.partner?.isUsPerson === true;
}
