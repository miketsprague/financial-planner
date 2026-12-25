// Pure home engine: a home with an optional mortgage plus dated sell/buy events, turned into
// per-year cash flows for the household projection. See specs/home-and-move.spec.md.
import type {
  BuyHomeEvent,
  Currency,
  LifeEvent,
  Mortgage,
  Plan,
  SellHomeEvent,
} from "@/types";
import { inflationFactor } from "./calculations";
import { UK_SDLT_2026_27 } from "./tax-config";

export const DEFAULT_SELLING_COST_RATE = 0.02;
export const DEFAULT_HOME_GROWTH_RATE = 0.01;
export const DEFAULT_PURCHASE_COSTS = 5_000;

const MONTHS_PER_YEAR = 12;

export type Convert = (amount: number, currency: Currency) => number;

export type HomeWarningCode =
  | "buy-while-owning"
  | "sell-without-home"
  | "in-the-past";

export type HomeWarning = { eventId: string; code: HomeWarningCode };

/** One projection year of home cash flows, all nominal and in the reporting currency. */
export type HomeYear = {
  /** Mortgage payments plus running-cost changes: counted as spending. */
  outgo: number;
  /** Net cash from sales (positive) and purchases (negative) at the start of the year. */
  lump: number;
  /** Home value at year end (0 when no home is held). */
  homeValue: number;
  /** Mortgage balance at year end. */
  mortgageBalance: number;
  /** Names of events that happened this year. */
  events: string[];
};

const finiteOr = (value: number, fallback: number): number =>
  Number.isFinite(value) ? value : fallback;

/** SDLT (England and Northern Ireland, standard main-residence rates) on a price in GBP. */
export function calculateStampDuty(priceGbp: number): number {
  if (!Number.isFinite(priceGbp) || priceGbp <= 0) return 0;
  const { bands } = UK_SDLT_2026_27.values;
  return bands.reduce((total, band, i) => {
    const upper = bands[i + 1]?.from ?? Infinity;
    return (
      total + Math.max(0, Math.min(priceGbp, upper) - band.from) * band.rate
    );
  }, 0);
}

type MortgageState = {
  balance: number;
  monthlyRate: number;
  monthsLeft: number;
  payment: number;
  interestOnly: boolean;
};

function startMortgage(
  mortgage: Mortgage,
  scale: number,
): MortgageState | null {
  const balance = finiteOr(mortgage.balance, 0) * scale;
  if (balance <= 0) return null;
  const months = Math.max(
    1,
    Math.round(finiteOr(mortgage.termYears, 0) * MONTHS_PER_YEAR),
  );
  const monthlyRate =
    Math.max(0, finiteOr(mortgage.annualRate, 0)) / MONTHS_PER_YEAR;
  const interestOnly = mortgage.repayment === "interest-only";
  const payment = interestOnly
    ? balance * monthlyRate
    : monthlyRate > 0
      ? (balance * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months))
      : balance / months;
  return { balance, monthlyRate, monthsLeft: months, payment, interestOnly };
}

/** Pays up to twelve monthly instalments; an interest-only balance falls due when the term ends. */
function payMortgageYear(state: MortgageState): {
  paid: number;
  balloon: number;
  next: MortgageState | null;
} {
  let { balance, monthsLeft } = state;
  let paid = 0;
  for (let m = 0; m < MONTHS_PER_YEAR && monthsLeft > 0; m++) {
    const interest = balance * state.monthlyRate;
    const payment = state.interestOnly
      ? interest
      : Math.min(state.payment, balance + interest);
    balance -= payment - interest;
    paid += payment;
    monthsLeft -= 1;
  }
  if (monthsLeft > 0)
    return { paid, balloon: 0, next: { ...state, balance, monthsLeft } };
  return { paid, balloon: state.interestOnly ? balance : 0, next: null };
}

type Holding = {
  value: number;
  growthRate: number;
  currency: Currency;
  mortgage: MortgageState | null;
};

const sortedEventsAt = (events: LifeEvent[], age: number): LifeEvent[] =>
  events
    .filter((e) => e.age === age)
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "sell-home" ? -1 : 1));

/**
 * Walks the plan year by year from the primary person's current age to `lastAge`.
 * Events occur at the start of the year, before that year's mortgage payments. Amounts on
 * events are in today's money and inflated to the event date; the home grows at its real
 * growth rate on top of inflation. A purchase while a home is still owned, or a sale with
 * no home, is ignored and reported as a warning. Only one home is held at a time.
 */
export function simulateHome(
  plan: Plan,
  convert: Convert,
  retirementAge: number,
  lastAge: number,
): { years: Map<number, HomeYear>; warnings: HomeWarning[] } {
  const years = new Map<number, HomeYear>();
  const warnings: HomeWarning[] = [];
  const events = (plan.lifeEvents ?? []).filter((e) => Number.isInteger(e.age));
  const { home } = plan;
  if (!home && events.length === 0) return { years, warnings };

  const { currentAge } = plan.profile;
  const rate = plan.assumptions.inflationRate;
  for (const e of plan.lifeEvents ?? []) {
    if (Number.isInteger(e.age) && e.age < currentAge)
      warnings.push({ eventId: e.id, code: "in-the-past" });
  }

  let holding: Holding | null = home
    ? {
        value: finiteOr(home.value, 0),
        growthRate: finiteOr(home.growthRate, 0),
        currency: home.currency,
        mortgage: home.mortgage ? startMortgage(home.mortgage, 1) : null,
      }
    : null;
  /** Running-cost change in today's money, reporting currency. */
  let runningCostToday = 0;

  const sell = (costRate: number): number => {
    if (!holding) return 0;
    const gross = holding.value;
    const owed = holding.mortgage?.balance ?? 0;
    const proceeds = convert(gross * (1 - costRate) - owed, holding.currency);
    holding = null;
    return proceeds;
  };

  for (let age = currentAge; age <= lastAge; age++) {
    const infl = inflationFactor(rate, age - currentAge);
    if (age > currentAge && holding) {
      holding.value *= (1 + holding.growthRate) * inflationFactor(rate, 1);
    }

    let lump = 0;
    const names: string[] = [];
    for (const event of sortedEventsAt(events, age)) {
      if (event.kind === "sell-home") {
        if (!holding) {
          warnings.push({ eventId: event.id, code: "sell-without-home" });
          continue;
        }
        lump += sell(
          Math.max(
            0,
            Math.min(1, finiteOr((event as SellHomeEvent).sellingCostRate, 0)),
          ),
        );
      } else {
        if (holding) {
          warnings.push({ eventId: event.id, code: "buy-while-owning" });
          continue;
        }
        const buy = event as BuyHomeEvent;
        const price = finiteOr(buy.price, 0) * infl;
        const stampDuty =
          buy.currency === "GBP" ? calculateStampDuty(price) : 0;
        const costs = finiteOr(buy.purchaseCosts, 0) * infl;
        const mortgage = buy.mortgage
          ? startMortgage(buy.mortgage, infl)
          : null;
        lump -= convert(
          price + stampDuty + costs - (mortgage?.balance ?? 0),
          buy.currency,
        );
        holding = {
          value: price,
          growthRate: finiteOr(buy.growthRate, 0),
          currency: buy.currency,
          mortgage,
        };
        runningCostToday += convert(
          finiteOr(buy.annualRunningCostChange, 0),
          buy.currency,
        );
      }
      names.push(event.name);
    }

    if (home?.countEquityAtRetirement && age === retirementAge && holding) {
      lump += sell(DEFAULT_SELLING_COST_RATE);
      names.push(home.name);
    }

    let outgo = runningCostToday * infl;
    if (holding?.mortgage) {
      const { paid, balloon, next } = payMortgageYear(holding.mortgage);
      outgo += convert(paid, holding.currency);
      lump -= convert(balloon, holding.currency);
      holding.mortgage = next;
    }

    years.set(age, {
      outgo,
      lump,
      homeValue: holding ? convert(holding.value, holding.currency) : 0,
      mortgageBalance: holding?.mortgage
        ? convert(holding.mortgage.balance, holding.currency)
        : 0,
      events: names,
    });
  }
  return { years, warnings };
}

/** Event warnings for the editor (same rules the projection applies). */
export function homeEventWarnings(plan: Plan): HomeWarning[] {
  const lastEvent = Math.max(
    plan.profile.currentAge,
    ...(plan.lifeEvents ?? []).map((e) =>
      Number.isInteger(e.age) ? e.age : 0,
    ),
  );
  return simulateHome(plan, (amount) => amount, Infinity, lastEvent).warnings;
}
