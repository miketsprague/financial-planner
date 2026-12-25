// Pure edit helpers for the Home card. Each returns a new plan.
import type {
  BuyHomeEvent,
  Home,
  LifeEvent,
  Mortgage,
  Plan,
  SellHomeEvent,
} from "@/types";
import {
  DEFAULT_HOME_GROWTH_RATE,
  DEFAULT_PURCHASE_COSTS,
  DEFAULT_SELLING_COST_RATE,
} from "./home";

export const DEFAULT_MORTGAGE: Mortgage = {
  balance: 0,
  annualRate: 0.045,
  termYears: 25,
  repayment: "repayment",
};

export function createDefaultHome(plan: Plan): Home {
  return {
    name: "My home",
    value: 0,
    currency: plan.profile.reportingCurrency,
    growthRate: DEFAULT_HOME_GROWTH_RATE,
  };
}

/** A new event, dated five years out (capped to the planning age), as a starting point. */
export function createDefaultEvent(
  plan: Plan,
  kind: LifeEvent["kind"],
  id: string,
): LifeEvent {
  const { currentAge, planningAge, reportingCurrency } = plan.profile;
  const age = Math.min(currentAge + 5, planningAge);
  if (kind === "sell-home") {
    return {
      id,
      kind,
      name: "Sell home",
      age,
      sellingCostRate: DEFAULT_SELLING_COST_RATE,
    };
  }
  return {
    id,
    kind,
    name: "Buy home",
    age,
    currency: reportingCurrency,
    price: 0,
    purchaseCosts: DEFAULT_PURCHASE_COSTS,
    growthRate: DEFAULT_HOME_GROWTH_RATE,
    annualRunningCostChange: 0,
  };
}

export function setHome(plan: Plan, home: Home | undefined): Plan {
  const { home: _previous, ...rest } = plan;
  void _previous;
  return home ? { ...rest, home } : rest;
}

export function addLifeEvent(plan: Plan, event: LifeEvent): Plan {
  return { ...plan, lifeEvents: [...(plan.lifeEvents ?? []), event] };
}

export function updateLifeEvent(
  plan: Plan,
  id: string,
  changes: Partial<Omit<SellHomeEvent, "id" | "kind">> &
    Partial<Omit<BuyHomeEvent, "id" | "kind">>,
): Plan {
  return {
    ...plan,
    lifeEvents: (plan.lifeEvents ?? []).map((e) =>
      e.id === id ? ({ ...e, ...changes } as LifeEvent) : e,
    ),
  };
}

/** Removes an event; the list disappears entirely once empty so the plan stays as saved before v4. */
export function removeLifeEvent(plan: Plan, id: string): Plan {
  const remaining = (plan.lifeEvents ?? []).filter((e) => e.id !== id);
  const { lifeEvents: _previous, ...rest } = plan;
  void _previous;
  return remaining.length > 0 ? { ...rest, lifeEvents: remaining } : rest;
}

/** Home value minus any mortgage, today, in the home's own currency. */
export function homeEquity(home: Home): number {
  return (
    (Number.isFinite(home.value) ? home.value : 0) -
    (Number.isFinite(home.mortgage?.balance)
      ? (home.mortgage?.balance ?? 0)
      : 0)
  );
}
