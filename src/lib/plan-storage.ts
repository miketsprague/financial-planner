import type {
  Account,
  AccountType,
  Assumptions,
  Benefit,
  BenefitKind,
  CashFlow,
  Currency,
  EmploymentStatus,
  FilingElection,
  Goal,
  GoalKind,
  Household,
  HouseholdMember,
  Home,
  LifeEvent,
  MonetaryAmount,
  Mortgage,
  Plan,
  PlanEnvelope,
  Profile,
  StoredPlan,
} from "@/types";
import { normalizePlan } from "./household";

/**
 * Current schema version for the versioned single-plan envelope (acceptance criterion 21).
 * v2 added the optional `plan.household`; v3 makes it always present (a household of one has no
 * `partner`). v4 adds the optional `plan.home` and `plan.lifeEvents` (sell/buy events). Older
 * envelopes are migrated on read: a missing household becomes a household of one, a missing home
 * and events stay absent, and every other field is kept exactly as saved.
 */
export const CURRENT_SCHEMA_VERSION = 4;

/** Schema versions that can be loaded (older ones are migrated on read). */
const SUPPORTED_SCHEMA_VERSIONS = [1, 2, 3, CURRENT_SCHEMA_VERSION];

/**
 * New, distinct `localStorage` key for the rebuilt plan model. Legacy
 * `financial-planner:plans` / `financial-planner:activePlanId` arrays are
 * left untouched on disk but are never read by this module (spec:
 * "Migration and Supersession").
 */
export const PLAN_STORAGE_KEY = "financial-planner:us-uk-plan:v1";

const ACCOUNT_TYPES: AccountType[] = [
  "cash",
  "uk-workplace-pension",
  "uk-sipp",
  "uk-isa",
  "uk-taxable",
  "us-401k",
  "us-traditional-ira",
  "us-roth-ira",
  "us-taxable-brokerage",
  "property",
  "other",
];

const GOAL_KINDS: GoalKind[] = ["expense", "income"];
const BENEFIT_KINDS: BenefitKind[] = [
  "uk-state-pension",
  "us-social-security",
  "other",
];
const CURRENCIES: Currency[] = ["GBP", "USD"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isCurrency(value: unknown): value is Currency {
  return typeof value === "string" && CURRENCIES.includes(value as Currency);
}

function isMonetaryAmount(value: unknown): value is MonetaryAmount {
  return (
    isRecord(value) &&
    isFiniteNumber(value.amount) &&
    isCurrency(value.currency)
  );
}

function isProfile(value: unknown): value is Profile {
  return (
    isRecord(value) &&
    isFiniteNumber(value.currentAge) &&
    isFiniteNumber(value.retirementAge) &&
    isFiniteNumber(value.planningAge) &&
    isFiniteNumber(value.yearsUKResident) &&
    isCurrency(value.reportingCurrency) &&
    isOptional(value.isUsPerson, isBoolean)
  );
}

function isCashFlow(value: unknown): value is CashFlow {
  return (
    isRecord(value) &&
    isMonetaryAmount(value.takeHomeIncome) &&
    isMonetaryAmount(value.currentSpending) &&
    isMonetaryAmount(value.retirementSpending)
  );
}

function isAccount(value: unknown): value is Account {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    typeof value.type === "string" &&
    ACCOUNT_TYPES.includes(value.type as AccountType) &&
    isCurrency(value.currency) &&
    isFiniteNumber(value.balance) &&
    isFiniteNumber(value.annualContribution) &&
    isFiniteNumber(value.expectedReturn)
  );
}

function isGoal(value: unknown): value is Goal {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isFiniteNumber(value.age) &&
    isFiniteNumber(value.amount) &&
    isCurrency(value.currency) &&
    typeof value.kind === "string" &&
    GOAL_KINDS.includes(value.kind as GoalKind)
  );
}

function isBenefit(value: unknown): value is Benefit {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    typeof value.kind === "string" &&
    BENEFIT_KINDS.includes(value.kind as BenefitKind) &&
    typeof value.enabled === "boolean" &&
    isFiniteNumber(value.startAge) &&
    isFiniteNumber(value.annualAmount) &&
    isCurrency(value.currency) &&
    isFiniteNumber(value.growthRate)
  );
}

const EMPLOYMENT_STATUSES: EmploymentStatus[] = [
  "employed",
  "self-employed",
  "retired",
  "not-working",
];

function isEmployment(value: unknown): value is EmploymentStatus {
  return (
    typeof value === "string" &&
    EMPLOYMENT_STATUSES.includes(value as EmploymentStatus)
  );
}

const FILING_ELECTIONS: FilingElection[] = ["auto", "mfj", "mfs"];

function isOptional<T>(value: unknown, guard: (v: unknown) => v is T): boolean {
  return value === undefined || guard(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isFilingElection(value: unknown): value is FilingElection {
  return (
    typeof value === "string" &&
    FILING_ELECTIONS.includes(value as FilingElection)
  );
}

function isHouseholdMember(value: unknown): value is HouseholdMember {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    isOptional(value.isUsPerson, isBoolean) &&
    isFiniteNumber(value.currentAge) &&
    isFiniteNumber(value.retirementAge) &&
    isFiniteNumber(value.planningAge) &&
    isEmployment(value.employment) &&
    isMonetaryAmount(value.takeHomeIncome) &&
    Array.isArray(value.accounts) &&
    value.accounts.every(isAccount) &&
    Array.isArray(value.benefits) &&
    value.benefits.every(isBenefit)
  );
}

function isHousehold(value: unknown): value is Household {
  return (
    isRecord(value) &&
    isEmployment(value.primaryEmployment) &&
    isOptional(value.primaryName, isString) &&
    isOptional(value.primaryIsUsPerson, isBoolean) &&
    isOptional(value.filingElection, isFilingElection) &&
    isOptional(value.partner, isHouseholdMember) &&
    Array.isArray(value.jointAccounts) &&
    value.jointAccounts.every(isAccount) &&
    isFiniteNumber(value.survivorSpendingRatio) &&
    value.survivorSpendingRatio >= 0 &&
    value.survivorSpendingRatio <= 1
  );
}

function isMortgage(value: unknown): value is Mortgage {
  return (
    isRecord(value) &&
    isFiniteNumber(value.balance) &&
    isFiniteNumber(value.annualRate) &&
    isFiniteNumber(value.termYears) &&
    (value.repayment === "repayment" || value.repayment === "interest-only")
  );
}

function isHome(value: unknown): value is Home {
  return (
    isRecord(value) &&
    isString(value.name) &&
    isFiniteNumber(value.value) &&
    isCurrency(value.currency) &&
    isFiniteNumber(value.growthRate) &&
    isOptional(value.mortgage, isMortgage) &&
    isOptional(value.countEquityAtRetirement, isBoolean)
  );
}

function isLifeEvent(value: unknown): value is LifeEvent {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isString(value.name) ||
    !isFiniteNumber(value.age)
  )
    return false;
  if (value.kind === "sell-home") return isFiniteNumber(value.sellingCostRate);
  return (
    value.kind === "buy-home" &&
    isCurrency(value.currency) &&
    isFiniteNumber(value.price) &&
    isFiniteNumber(value.purchaseCosts) &&
    isFiniteNumber(value.growthRate) &&
    isFiniteNumber(value.annualRunningCostChange) &&
    isOptional(value.mortgage, isMortgage)
  );
}

function isAssumptions(value: unknown): value is Assumptions {
  return (
    isRecord(value) &&
    isFiniteNumber(value.inflationRate) &&
    (value.usInflationRate === undefined ||
      isFiniteNumber(value.usInflationRate)) &&
    (value.separateInflationPaths === undefined ||
      typeof value.separateInflationPaths === "boolean") &&
    isFiniteNumber(value.returnVolatility) &&
    isFiniteNumber(value.gbpPerUsd) &&
    isFiniteNumber(value.simulationRuns)
  );
}

/**
 * Defensive, fully-structural validation of an unknown value as a saved plan
 * (acceptance criterion 22). Every field is checked; nothing is assumed. Plans saved before every
 * plan was a household have no `household`; `normalizePlan` upgrades them.
 */
export function isValidPlan(value: unknown): value is StoredPlan {
  if (!isRecord(value)) return false;
  if (!isProfile(value.profile)) return false;
  if (!isCashFlow(value.cashFlow)) return false;
  if (!Array.isArray(value.accounts) || !value.accounts.every(isAccount))
    return false;
  if (!Array.isArray(value.goals) || !value.goals.every(isGoal)) return false;
  if (!Array.isArray(value.benefits) || !value.benefits.every(isBenefit))
    return false;
  if (!isAssumptions(value.assumptions)) return false;
  if (value.household !== undefined && !isHousehold(value.household))
    return false;
  if (!isOptional(value.home, isHome)) return false;
  if (
    value.lifeEvents !== undefined &&
    (!Array.isArray(value.lifeEvents) || !value.lifeEvents.every(isLifeEvent))
  )
    return false;
  return true;
}

/**
 * Defensive validation of an unknown value as a full `PlanEnvelope`.
 * Unknown or unsupported schema versions are rejected rather than guessed at.
 */
export function isValidPlanEnvelope(
  value: unknown,
): value is Omit<PlanEnvelope, "plan"> & { plan: StoredPlan } {
  return (
    isRecord(value) &&
    typeof value.schemaVersion === "number" &&
    SUPPORTED_SCHEMA_VERSIONS.includes(value.schemaVersion) &&
    typeof value.updatedAt === "string" &&
    isValidPlan(value.plan)
  );
}

export function createPlanEnvelope(plan: Plan): PlanEnvelope {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    plan,
  };
}

/** Serialise a plan into a pretty-printed, human-inspectable JSON envelope for export. */
export function serializePlanEnvelope(plan: Plan): string {
  return JSON.stringify(createPlanEnvelope(plan), null, 2);
}

export type ParseResult =
  | { ok: true; plan: Plan }
  | { ok: false; error: string };

/**
 * Parse and validate a JSON string as a plan envelope. Invalid or
 * unsupported files are rejected with an explanatory error rather than
 * throwing or destroying the current plan (acceptance criterion 22).
 */
export function parsePlanEnvelope(raw: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }

  if (!isValidPlanEnvelope(parsed)) {
    return {
      ok: false,
      error:
        "That file is not a supported plan export. It may be from a different app, a different schema version, or corrupted.",
    };
  }

  return { ok: true, plan: normalizePlan(parsed.plan) };
}

function hasLocalStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

/** Load the saved plan from `localStorage`, or `null` if absent or invalid. */
export function loadStoredPlan(): Plan | null {
  if (!hasLocalStorage()) return null;
  try {
    const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
    if (raw === null) return null;
    const result = parsePlanEnvelope(raw);
    return result.ok ? result.plan : null;
  } catch {
    return null;
  }
}

/** Persist a plan to `localStorage` as a versioned envelope (acceptance criterion 21). */
export function saveStoredPlan(plan: Plan): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, serializePlanEnvelope(plan));
  } catch {
    // localStorage may be unavailable (private browsing quota exceeded, etc.) — fail silently.
  }
}

/** Remove the saved plan from `localStorage`, used by the reset action. */
export function clearStoredPlan(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(PLAN_STORAGE_KEY);
  } catch {
    // ignore
  }
}
