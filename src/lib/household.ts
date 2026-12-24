import type { Account, Benefit, Plan, ProjectionPoint } from "@/types";
import {
  allocateCashFlow,
  benefitIncomeAtAge,
  inflationFactor,
  isValidProjectionProfile,
} from "./calculations";
import { convertToReportingCurrency, normalizeRate } from "./currency";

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

/**
 * Deterministic annual projection for a two-person household. Returns `[]`
 * when the plan has no household or either profile is invalid.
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
 */
export function projectHousehold(plan: Plan): HouseholdProjectionPoint[] {
  const { household, profile, cashFlow, assumptions } = plan;
  if (!household) return [];
  const partner = household.partner;
  if (!isValidProjectionProfile(profile) || !isValidProjectionProfile(partner))
    return [];

  const currency = profile.reportingCurrency;
  const convert = (amount: number, c: Account["currency"]) =>
    convertToReportingCurrency(amount, c, currency, assumptions.gbpPerUsd);

  const ratio = normalizeRate(household.survivorSpendingRatio, 0, 1);
  const offset = partner.currentAge - profile.currentAge;

  type Slot = { account: Account; owner: "primary" | "partner" | "joint" };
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
  let balances = slots.map((s) =>
    convert(s.account.balance, s.account.currency),
  );

  const incomeOf = (m: {
    takeHomeIncome: { amount: number; currency: Account["currency"] };
  }) => convert(m.takeHomeIncome.amount, m.takeHomeIncome.currency);
  const primaryIncome =
    household.primaryEmployment === "retired" ||
    household.primaryEmployment === "not-working"
      ? 0
      : convert(
          cashFlow.takeHomeIncome.amount,
          cashFlow.takeHomeIncome.currency,
        );
  const partnerIncome =
    partner.employment === "retired" || partner.employment === "not-working"
      ? 0
      : incomeOf(partner);

  const currentSpending = convert(
    cashFlow.currentSpending.amount,
    cashFlow.currentSpending.currency,
  );
  const retirementSpending = convert(
    cashFlow.retirementSpending.amount,
    cashFlow.retirementSpending.currency,
  );

  const lastAge = Math.max(profile.planningAge, partner.planningAge - offset);
  const points: HouseholdProjectionPoint[] = [];

  for (let age = profile.currentAge; age <= lastAge; age++) {
    const partnerAge = age + offset;
    const primaryAlive = age <= profile.planningAge;
    const partnerAlive = partnerAge <= partner.planningAge;
    const primaryRetired = age >= profile.retirementAge;
    const partnerRetired = partnerAge >= partner.retirementAge;
    const primaryWorking = primaryAlive && !primaryRetired;
    const partnerWorking = partnerAlive && !partnerRetired;
    const allRetired =
      (!primaryAlive || primaryRetired) && (!partnerAlive || partnerRetired);
    const survivorMode = !primaryAlive || !partnerAlive;

    const growths = balances.map(
      (b, i) => b * normalizeRate(slots[i].account.expectedReturn, -1, 1),
    );
    const postGrowth = balances.map((b, i) => b + growths[i]);

    const index = inflationFactor(
      assumptions.inflationRate,
      age - profile.currentAge,
    );
    const baseSpending = allRetired ? retirementSpending : currentSpending;
    const spending = baseSpending * index * (survivorMode ? ratio : 1);

    const earnedIncome =
      (primaryWorking ? primaryIncome : 0) +
      (partnerWorking ? partnerIncome : 0);

    const convertFn = convert;
    const primaryBenefits = primaryAlive
      ? benefitIncomeAtAge(plan.benefits, age, convertFn)
      : 0;
    const partnerBenefits = partnerAlive
      ? benefitIncomeAtAge(partner.benefits, partnerAge, convertFn)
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
        convertFn,
      );
      const inherited = benefitIncomeAtAge(
        stateOnly(deceasedBenefits),
        deceasedLastAge,
        convertFn,
      );
      benefitIncome += Math.max(0, inherited - own);
    }

    const netCashFlow = earnedIncome - spending + benefitIncome;
    const contributing = slots.map((s) => {
      const working =
        s.owner === "primary"
          ? primaryWorking
          : s.owner === "partner"
            ? partnerWorking
            : primaryWorking || partnerWorking;
      return working
        ? convert(s.account.annualContribution, s.account.currency)
        : 0;
    });

    const { deltas, contributionApplied, shortfall } = allocateCashFlow({
      postGrowthBalances: postGrowth,
      isCashAccount: slots.map((s) => s.account.type === "cash"),
      requestedContributions: contributing,
      netCashFlow,
      allowContributions: primaryWorking || partnerWorking,
    });

    const closing = postGrowth.map((b, i) => Math.max(0, b + deltas[i]));
    points.push({
      age,
      phase: primaryRetired ? "retirement" : "accumulation",
      openingBalance: balances.reduce((a, b) => a + b, 0),
      contribution: contributionApplied,
      earnedIncome,
      spending,
      benefits: benefitIncome,
      goals: 0,
      investmentGrowth: growths.reduce((a, b) => a + b, 0),
      closingBalance: closing.reduce((a, b) => a + b, 0),
      shortfall,
      primaryAge: age,
      partnerAge,
      primaryAlive,
      partnerAlive,
    });
    balances = closing;
  }
  return points;
}
