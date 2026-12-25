// Pure survivor case: what the surviving spouse needs if the other dies at a chosen age.
// Re-runs the household engines on a copy of the plan with the deceased's planning age cut short
// and the survivor spending ratio applied, then taxes the first survivor year as a single filer.
// No tax figures are encoded here; tax comes from the year-keyed engines via tax-aware-solver.
import type { Benefit, Plan } from "@/types";
import { benefitIncomeAtAge, inflationFactor } from "./calculations";
import { convertToReportingCurrency, normalizeGbpPerUsd } from "./currency";
import { computeHeadlineFigures } from "./headline";
import {
  allAccounts,
  householdRetirementAge,
  isValidHousehold,
  projectHousehold,
} from "./household";
import { solveRequiredPortfolio } from "./required-portfolio";
import {
  solveSingleFilerYear,
  solveTaxAwareRequiredPortfolio,
  wrapperForAccountType,
  TAX_AWARE_UK_YEAR,
  TAX_AWARE_US_YEAR,
} from "./tax-aware-solver";
import type { VerifiedStatus } from "./tax-config";

export type SurvivorWho = "primary" | "partner";

export type SurvivorInput = {
  /** Who dies first. */
  deceased: SurvivorWho;
  /** Last age the deceased is alive (their own age); the survivor years start the year after. */
  deathAge: number;
  /** Share of household spending the survivor keeps, 0–1. Defaults to the household's setting. */
  spendingRatio?: number;
};

export type SurvivorTaxYear = {
  /** Reporting currency, today's money. */
  grossWithdrawal: number;
  ukTax: number;
  usTax: number;
  totalTax: number;
  /** "single" when the survivor is a US person; "none" when no US tax applies. */
  usFilingStatus: "single" | "none";
};

export type SurvivorCaseResult = {
  deceased: SurvivorWho;
  /** Normalised death age (deceased's own age). */
  deathAge: number;
  spendingRatio: number;
  /** Survivor's age in the first survivor year. */
  survivorStartAge: number;
  /** Number of years the survivor lives on alone, up to their planning age (0 if none). */
  survivorYears: number;
  /** Pot needed at retirement (today's money) if both reach their planning ages. */
  bothLiveRequiredPot: number;
  /** Pot needed at retirement (today's money) in the survivor scenario. */
  requiredPot: number;
  /** Projected balance at the scenario's retirement age (today's money), or null. */
  projected: number | null;
  /** projected - requiredPot; negative is a shortfall. */
  difference: number | null;
  /** Monte Carlo success probability at `requiredPot`. */
  successProbability: number;
  /** True when the pots above are after UK/US tax. */
  afterTax: boolean;
  /** First survivor year, reporting currency, today's money. Null when there are no survivor years. */
  firstSurvivorYear: {
    spending: number;
    /** State and other benefits the survivor receives, including any transferred top-up. */
    benefits: number;
    /** Extra State Pension / Social Security inherited above the survivor's own. */
    inheritedTopUp: number;
    /** Null when the survivor is still working (tax on earnings is not modelled). */
    tax: SurvivorTaxYear | null;
  } | null;
  usesUnverifiedFigures: boolean;
  weakestStatus: VerifiedStatus;
  taxYearLabel: string;
  assumptions: readonly string[];
};

export const SURVIVOR_ASSUMPTIONS: readonly string[] = [
  "The age of death and who dies first are your assumptions, not predictions.",
  "Household spending is multiplied by the survivor spending ratio you set from the year after the death.",
  "The survivor inherits all accounts of the person who dies, and receives the higher of their own and the deceased's State Pension / Social Security (benefit transfer rules are simplified). Other benefits stop.",
  "The survivor is taxed as a single filer: UK income tax, and US single-filer tax with a UK credit if they are a US person. Qualifying-surviving-spouse status, the year-of-death joint return and survivor-specific rules are not modelled.",
  "Tax for the survivor is computed for the first survivor year in today's money using 2026 tables, as in the household number.",
];

const nn = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Normalises the inputs, or null when the plan has no valid household to run a survivor case on. */
export function normaliseSurvivorInput(
  plan: Plan,
  input: SurvivorInput,
): Required<SurvivorInput> | null {
  const { household, profile } = plan;
  if (!household || !isValidHousehold(plan)) return null;
  const person = input.deceased === "primary" ? profile : household.partner;
  const finite = Number.isFinite(input.deathAge) ? input.deathAge : 0;
  const deathAge = Math.min(
    Math.max(Math.round(finite), person.currentAge + 1),
    person.planningAge,
  );
  const rawRatio = input.spendingRatio ?? household.survivorSpendingRatio;
  const spendingRatio = Math.min(
    1,
    Math.max(0, Number.isFinite(rawRatio) ? rawRatio : 0),
  );
  return { deceased: input.deceased, deathAge, spendingRatio };
}

/** The plan with the deceased's life cut short at `deathAge` and the survivor ratio applied. */
export function applySurvivorScenario(
  plan: Plan,
  input: Required<SurvivorInput>,
): Plan {
  const next = structuredClone(plan);
  const household = next.household!;
  household.survivorSpendingRatio = input.spendingRatio;
  const person =
    input.deceased === "primary" ? next.profile : household.partner;
  person.planningAge = input.deathAge;
  person.retirementAge = Math.min(person.retirementAge, input.deathAge);
  return next;
}

/**
 * Survivor case for a household plan, or null when the plan has no valid household or cannot be
 * solved. `taxAware` solves the pots after UK/US tax (as the tax-aware headline does); the
 * survivor's single-filer tax year is reported either way.
 */
export function computeSurvivorCase(
  plan: Plan,
  rawInput: SurvivorInput,
  options: { taxAware?: boolean } = {},
): SurvivorCaseResult | null {
  const input = normaliseSurvivorInput(plan, rawInput);
  if (!input) return null;
  const household = plan.household!;
  const scenario = applySurvivorScenario(plan, input);

  const solve = (p: Plan) =>
    options.taxAware
      ? solveTaxAwareRequiredPortfolio(p)
      : solveRequiredPortfolio(p);
  const baseline = solve(plan);
  const result = solve(scenario);
  if (!baseline || !result) return null;

  const { profile, assumptions } = scenario;
  const partner = scenario.household!.partner;
  const offset = partner.currentAge - profile.currentAge;
  const deceasedIsPrimary = input.deceased === "primary";
  const survivor = deceasedIsPrimary ? partner : profile;
  const survivorOffset = deceasedIsPrimary ? offset : 0;
  // Primary age of the first year the survivor is alone.
  const firstPrimaryAge = deceasedIsPrimary
    ? input.deathAge + 1
    : input.deathAge + 1 - offset;
  const survivorStartAge = firstPrimaryAge + survivorOffset;
  const survivorYears = Math.max(
    0,
    survivor.planningAge - survivorStartAge + 1,
  );

  const projection = projectHousehold(scenario);
  const retirementAge = householdRetirementAge(scenario);
  const atRetirement = projection.find((p) => p.age === retirementAge);
  const figures = computeHeadlineFigures(
    scenario,
    result.requiredPot,
    atRetirement ? atRetirement.closingBalance : null,
    "todays",
  );

  const reporting = profile.reportingCurrency;
  const gbpPerUsd = normalizeGbpPerUsd(assumptions.gbpPerUsd);
  const toGbp = (amount: number, from: "GBP" | "USD") =>
    convertToReportingCurrency(amount, from, "GBP", gbpPerUsd);
  const fromGbp = (gbp: number) =>
    convertToReportingCurrency(gbp, "GBP", reporting, gbpPerUsd);

  let firstSurvivorYear: SurvivorCaseResult["firstSurvivorYear"] = null;
  let usesUnverified = false;
  let weakest: VerifiedStatus = "verified";

  const point =
    survivorYears > 0
      ? projection.find((p) => p.age === firstPrimaryAge)
      : undefined;
  if (point) {
    const deflator = inflationFactor(
      assumptions.inflationRate,
      firstPrimaryAge - profile.currentAge,
    );
    const survivorBenefits = deceasedIsPrimary
      ? household.partner.benefits
      : plan.benefits;
    const deceasedBenefits = deceasedIsPrimary
      ? plan.benefits
      : household.partner.benefits;
    const at = (benefits: Benefit[], age: number, kinds?: Benefit["kind"][]) =>
      benefitIncomeAtAge(
        kinds ? benefits.filter((b) => kinds.includes(b.kind)) : benefits,
        age,
        toGbp,
      ) / deflator;
    const ownSp = at(survivorBenefits, survivorStartAge, ["uk-state-pension"]);
    const ownSs = at(survivorBenefits, survivorStartAge, [
      "us-social-security",
    ]);
    const ownOther = at(survivorBenefits, survivorStartAge, ["other"]);
    const inheritedSp = at(deceasedBenefits, input.deathAge, [
      "uk-state-pension",
    ]);
    const inheritedSs = at(deceasedBenefits, input.deathAge, [
      "us-social-security",
    ]);
    const inheritedState = inheritedSp + inheritedSs;
    const topUp = Math.max(0, inheritedState - ownSp - ownSs);
    // Attribute the top-up to the deceased's mix so each kind is taxed on its own rules.
    const spTopUp =
      inheritedState > 0 ? (topUp * inheritedSp) / inheritedState : 0;
    const ssTopUp = topUp - spTopUp;

    const spendingGbp = toGbp(point.spending / deflator, reporting);
    const benefitsGbp = ownSp + ownSs + ownOther + topUp;
    const stillWorking = point.earnedIncome > 0;
    const usPerson = deceasedIsPrimary
      ? household.partner.isUsPerson === true
      : household.primaryIsUsPerson === true;

    let tax: SurvivorTaxYear | null = null;
    if (!stillWorking) {
      const single = solveSingleFilerYear({
        spendingToday: spendingGbp,
        statePension: ownSp + spTopUp,
        socialSecurity: ownSs + ssTopUp,
        otherBenefits: ownOther,
        age: survivorStartAge,
        usPerson,
        usdPerGbp: 1 / gbpPerUsd,
        buckets: allAccounts(plan).map((a) => ({
          wrapper: wrapperForAccountType(a.type),
          weight: toGbp(nn(a.balance), a.currency),
        })),
      });
      tax = {
        grossWithdrawal: fromGbp(single.grossWithdrawal),
        ukTax: fromGbp(single.ukTax),
        usTax: fromGbp(single.usResidualTax),
        totalTax: fromGbp(single.totalTax),
        usFilingStatus: usPerson ? "single" : "none",
      };
      usesUnverified = single.usesUnverifiedFigures;
      weakest = single.weakestStatus;
    }
    firstSurvivorYear = {
      spending: fromGbp(spendingGbp),
      benefits: fromGbp(benefitsGbp),
      inheritedTopUp: fromGbp(topUp),
      tax,
    };
  }

  const solverUnverified =
    options.taxAware && "usesUnverifiedFigures" in result
      ? result.usesUnverifiedFigures
      : false;
  const rank: Record<VerifiedStatus, number> = {
    verified: 0,
    secondary: 1,
    unverified: 2,
  };
  if (
    options.taxAware &&
    "weakestStatus" in result &&
    rank[result.weakestStatus] > rank[weakest]
  )
    weakest = result.weakestStatus;
  usesUnverified = usesUnverified || solverUnverified;
  const usInPlay =
    household.primaryIsUsPerson === true ||
    household.partner.isUsPerson === true;

  return {
    deceased: input.deceased,
    deathAge: input.deathAge,
    spendingRatio: input.spendingRatio,
    survivorStartAge,
    survivorYears,
    bothLiveRequiredPot: baseline.requiredPot,
    requiredPot: result.requiredPot,
    projected: figures.projected,
    difference: figures.difference,
    successProbability: result.successProbability,
    afterTax: options.taxAware === true,
    firstSurvivorYear,
    usesUnverifiedFigures: usesUnverified,
    weakestStatus: weakest,
    taxYearLabel: usInPlay
      ? `UK ${TAX_AWARE_UK_YEAR} · US ${TAX_AWARE_US_YEAR}`
      : `UK ${TAX_AWARE_UK_YEAR}`,
    assumptions: SURVIVOR_ASSUMPTIONS,
  };
}
