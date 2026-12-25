import type {
  Account,
  AccountOwner,
  Benefit,
  Household,
  HouseholdMember,
  Plan,
} from "@/types";
import {
  DEFAULT_SURVIVOR_SPENDING_RATIO,
  isPrimaryUsPerson,
} from "./household";

export type OwnedAccount = { account: Account; owner: AccountOwner };

/** Starting household for "Me and a partner": a partner of the same age with no accounts. */
export function createDefaultHousehold(plan: Plan): Household {
  const { profile, cashFlow } = plan;
  const partner: HouseholdMember = {
    name: "Partner",
    isUsPerson: isPrimaryUsPerson(plan),
    currentAge: profile.currentAge,
    retirementAge: profile.retirementAge,
    planningAge: profile.planningAge,
    employment: "employed",
    takeHomeIncome: { ...cashFlow.takeHomeIncome, amount: 0 },
    accounts: [],
    benefits: [],
  };
  return {
    primaryName: "You",
    primaryIsUsPerson: isPrimaryUsPerson(plan),
    filingElection: "auto",
    primaryEmployment: "employed",
    partner,
    jointAccounts: [],
    survivorSpendingRatio: DEFAULT_SURVIVOR_SPENDING_RATIO,
  };
}

/** Every account with its owner, in primary, partner, joint order. */
export function listOwnedAccounts(plan: Plan): OwnedAccount[] {
  const { household } = plan;
  const owned = plan.accounts.map((account) => ({
    account,
    owner: "primary" as const,
  }));
  if (!household) return owned;
  return [
    ...owned,
    ...household.partner.accounts.map((account) => ({
      account,
      owner: "partner" as const,
    })),
    ...household.jointAccounts.map((account) => ({
      account,
      owner: "joint" as const,
    })),
  ];
}

function withAccountLists(
  plan: Plan,
  map: (accounts: Account[], owner: AccountOwner) => Account[],
): Plan {
  const { household } = plan;
  const next: Plan = { ...plan, accounts: map(plan.accounts, "primary") };
  if (!household) return next;
  return {
    ...next,
    household: {
      ...household,
      partner: {
        ...household.partner,
        accounts: map(household.partner.accounts, "partner"),
      },
      jointAccounts: map(household.jointAccounts, "joint"),
    },
  };
}

export function addOwnedAccount(
  plan: Plan,
  owner: AccountOwner,
  account: Account,
): Plan {
  return withAccountLists(plan, (accounts, o) =>
    o === owner ? [...accounts, account] : accounts,
  );
}

export function updateOwnedAccount(
  plan: Plan,
  id: string,
  changes: Partial<Omit<Account, "id">>,
): Plan {
  return withAccountLists(plan, (accounts) =>
    accounts.map((a) => (a.id === id ? { ...a, ...changes } : a)),
  );
}

export function removeOwnedAccount(plan: Plan, id: string): Plan {
  return withAccountLists(plan, (accounts) =>
    accounts.filter((a) => a.id !== id),
  );
}

/** Move an account to another owner, keeping its position among the new owner's accounts. */
export function moveAccountOwner(
  plan: Plan,
  id: string,
  owner: AccountOwner,
): Plan {
  const found = listOwnedAccounts(plan).find((o) => o.account.id === id);
  if (!found || found.owner === owner) return plan;
  return addOwnedAccount(removeOwnedAccount(plan, id), owner, found.account);
}

/** Update the partner's household member fields. No-op without a household. */
export function updatePartner(
  plan: Plan,
  changes: Partial<Omit<HouseholdMember, "accounts" | "benefits">>,
): Plan {
  if (!plan.household) return plan;
  return {
    ...plan,
    household: {
      ...plan.household,
      partner: { ...plan.household.partner, ...changes },
    },
  };
}

export function updateHouseholdFields(
  plan: Plan,
  changes: Partial<Omit<Household, "partner" | "jointAccounts">>,
): Plan {
  if (!plan.household) return plan;
  const profile =
    changes.primaryIsUsPerson === undefined
      ? plan.profile
      : { ...plan.profile, isUsPerson: changes.primaryIsUsPerson };
  return { ...plan, profile, household: { ...plan.household, ...changes } };
}

/** Sets the primary person's US-person flag, with or without a household. */
export function setPrimaryUsPerson(plan: Plan, isUsPerson: boolean): Plan {
  const profile = { ...plan.profile, isUsPerson };
  return plan.household
    ? {
        ...plan,
        profile,
        household: { ...plan.household, primaryIsUsPerson: isUsPerson },
      }
    : { ...plan, profile };
}

function mapPartnerBenefits(
  plan: Plan,
  map: (benefits: Benefit[]) => Benefit[],
): Plan {
  if (!plan.household) return plan;
  const { partner } = plan.household;
  return {
    ...plan,
    household: {
      ...plan.household,
      partner: { ...partner, benefits: map(partner.benefits) },
    },
  };
}

export const addPartnerBenefit = (plan: Plan, benefit: Benefit): Plan =>
  mapPartnerBenefits(plan, (b) => [...b, benefit]);

export const updatePartnerBenefit = (
  plan: Plan,
  id: string,
  changes: Partial<Omit<Benefit, "id">>,
): Plan =>
  mapPartnerBenefits(plan, (b) =>
    b.map((x) => (x.id === id ? { ...x, ...changes } : x)),
  );

export const removePartnerBenefit = (plan: Plan, id: string): Plan =>
  mapPartnerBenefits(plan, (b) => b.filter((x) => x.id !== id));

/** Switch to "just me": drops the partner, their accounts and benefits, and joint accounts. */
export function removeHousehold(plan: Plan): Plan {
  const { household: _household, ...rest } = plan;
  void _household;
  return rest;
}
