/**
 * Core domain types for the US–UK personal financial planner.
 * See `specs/us-uk-personal-planner.spec.md` for the authoritative data model.
 */

export type Locale = "en-GB" | "en-US";

/** The only two currencies the planner supports. */
export type Currency = "GBP" | "USD";

/** Account/wrapper types supported by the planner (acceptance criterion 4). */
export type AccountType =
  | "cash"
  | "uk-workplace-pension"
  | "uk-sipp"
  | "uk-isa"
  | "uk-taxable"
  | "us-401k"
  | "us-traditional-ira"
  | "us-roth-ira"
  | "us-taxable-brokerage"
  | "property"
  | "other";

export type GoalKind = "expense" | "income";

export type BenefitKind = "uk-state-pension" | "us-social-security" | "other";

export type ProjectionPhase = "accumulation" | "retirement";

/** A monetary value with its own explicit currency (acceptance criterion 2). */
export type MonetaryAmount = {
  amount: number;
  currency: Currency;
};

export type Profile = {
  currentAge: number;
  retirementAge: number;
  planningAge: number;
  /** Non-negative number used only for the UK long-term-residence educational milestone. */
  yearsUKResident: number;
  reportingCurrency: Currency;
  /** US citizen or tax resident; drives US tax. Unset (older plans) is treated as false. */
  isUsPerson?: boolean;
};

export type CashFlow = {
  takeHomeIncome: MonetaryAmount;
  currentSpending: MonetaryAmount;
  retirementSpending: MonetaryAmount;
};

export type Account = {
  id: string;
  name: string;
  type: AccountType;
  currency: Currency;
  balance: number;
  annualContribution: number;
  /** Nominal annual fraction, e.g. 0.05 for 5%. */
  expectedReturn: number;
};

export type Goal = {
  id: string;
  name: string;
  age: number;
  amount: number;
  currency: Currency;
  kind: GoalKind;
};

export type Benefit = {
  id: string;
  name: string;
  kind: BenefitKind;
  enabled: boolean;
  startAge: number;
  annualAmount: number;
  currency: Currency;
  /** Nominal annual growth fraction applied from `startAge`. */
  growthRate: number;
};

export type Assumptions = {
  /** Annual fraction, e.g. 0.025 for 2.5%. UK CPI; also the US rate unless separate paths are enabled. */
  inflationRate: number;
  /** US CPI annual fraction. Only used when `separateInflationPaths` is true. */
  usInflationRate?: number;
  /**
   * Off by default. When true, GBP amounts inflate at `inflationRate` (UK CPI), USD amounts at
   * `usInflationRate`, and today's-money values deflate by the reporting currency's CPI.
   */
  separateInflationPaths?: boolean;
  /** Annual standard deviation used by the Monte Carlo simulation, 0–0.6. */
  returnVolatility: number;
  /** Positive GBP value of one USD, user-supplied. */
  gbpPerUsd: number;
  /** Bounded 500–5,000, defaulting to 1,000. */
  simulationRuns: number;
};

export type EmploymentStatus =
  | "employed"
  | "self-employed"
  | "retired"
  | "not-working";

/**
 * Second person in a household. The plan's top-level
 * `profile`/`accounts`/`benefits` always describe the primary person.
 */
export type HouseholdMember = {
  name: string;
  /** US person for tax purposes (citizen/green-card holder). Defaults to false when absent. */
  isUsPerson?: boolean;
  currentAge: number;
  retirementAge: number;
  planningAge: number;
  employment: EmploymentStatus;
  /** Take-home income while working (stops at `retirementAge`). */
  takeHomeIncome: MonetaryAmount;
  accounts: Account[];
  benefits: Benefit[];
};

/**
 * US filing election for a couple where at least one is a US person:
 * `auto` = whichever of married-filing-jointly / separately gives lower tax.
 */
export type FilingElection = "auto" | "mfj" | "mfs";

/** Who owns an account in a household. */
export type AccountOwner = "primary" | "partner" | "joint";

export type Household = {
  /** Display name of the primary person (the plan's top-level profile). */
  primaryName?: string;
  /** Primary person is a US person for tax purposes. Defaults to false when absent. */
  primaryIsUsPerson?: boolean;
  /** Defaults to `auto` when absent. */
  filingElection?: FilingElection;
  /** Employment of the primary person (the plan's top-level profile). */
  primaryEmployment: EmploymentStatus;
  /** Absent for a household of one. */
  partner?: HouseholdMember;
  /** Accounts owned jointly; contributions continue while either person works. */
  jointAccounts: Account[];
  /** Fraction of household spending retained after one person dies, e.g. 0.7. */
  survivorSpendingRatio: number;
};

export type MortgageRepayment = "repayment" | "interest-only";

/**
 * A mortgage. `balance` is the amount owed now (on a `Home`) or the amount borrowed at purchase
 * (on a `BuyHomeEvent`, in today's money). The rate is a fixed nominal annual fraction.
 */
export type Mortgage = {
  balance: number;
  annualRate: number;
  termYears: number;
  repayment: MortgageRepayment;
};

/** The household's home. Its equity is excluded from the investable pot unless counted at retirement. */
export type Home = {
  name: string;
  value: number;
  currency: Currency;
  /** Real (above-inflation) annual growth fraction, e.g. 0.01. */
  growthRate: number;
  mortgage?: Mortgage;
  /** Release the equity into the pot at retirement (sell and downsize/rent). Defaults to false. */
  countEquityAtRetirement?: boolean;
};

/** Events happen at the start of the year in which the primary person reaches `age`. */
export type SellHomeEvent = {
  id: string;
  kind: "sell-home";
  name: string;
  age: number;
  /** Fraction of the sale price, e.g. 0.02. */
  sellingCostRate: number;
};

/** Money amounts are in today's money and are inflated to the event date. */
export type BuyHomeEvent = {
  id: string;
  kind: "buy-home";
  name: string;
  age: number;
  currency: Currency;
  price: number;
  /** Legal, survey and moving costs on top of stamp duty. */
  purchaseCosts: number;
  /** Real annual growth fraction of the new home. */
  growthRate: number;
  /** New mortgage; `balance` is the amount borrowed. */
  mortgage?: Mortgage;
  /** Change in yearly running costs from this date, positive = more spending. */
  annualRunningCostChange: number;
};

export type LifeEvent = SellHomeEvent | BuyHomeEvent;

export type Plan = {
  profile: Profile;
  cashFlow: CashFlow;
  accounts: Account[];
  goals: Goal[];
  benefits: Benefit[];
  assumptions: Assumptions;
  /** Always present: a household of one (no `partner`) or two. */
  household: Household;
  /** The home, if any. Absent in plans saved before schema v4. */
  home?: Home;
  /** Dated sell/buy events. Absent in plans saved before schema v4. */
  lifeEvents?: LifeEvent[];
};

/**
 * A plan as saved by schema v1/v2, before every plan became a household. Only used to
 * load saved plans; `normalizePlan` upgrades it to a `Plan`.
 */
export type StoredPlan = Omit<Plan, "household"> & { household?: Household };

/** Versioned single-plan `localStorage` envelope (acceptance criterion 21). */
export type PlanEnvelope = {
  schemaVersion: number;
  updatedAt: string;
  plan: Plan;
};

/** One annual point in the reporting currency (acceptance criterion 8). */
export type ProjectionPoint = {
  age: number;
  phase: ProjectionPhase;
  openingBalance: number;
  contribution: number;
  earnedIncome: number;
  spending: number;
  benefits: number;
  goals: number;
  /** Net cash from home sale/purchase events (positive = released into the pot). */
  homeEvents?: number;
  investmentGrowth: number;
  closingBalance: number;
  /** Amount of a cash-flow deficit that could not be funded by any account balance. */
  shortfall: number;
};

export type MonteCarloPercentilePoint = {
  age: number;
  p10: number;
  p50: number;
  p90: number;
};

export type MonteCarloResult = {
  /** Fraction of paths, 0–1, that never depleted (acceptance criteria 11–12). */
  successProbability: number;
  percentiles: MonteCarloPercentilePoint[];
  seed: number;
  runs: number;
};

export type InsightSeverity = "info" | "warning";

export type Insight = {
  id: string;
  severity: InsightSeverity;
  title: string;
  detail: string;
};

/** How the dashboard chart presents projected values. */
export type ValueView = "nominal" | "today";
