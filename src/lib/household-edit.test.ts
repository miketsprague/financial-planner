import { describe, it, expect } from "vitest";
import { createExamplePlan } from "./example-plan";
import {
  addOwnedAccount,
  addPartner,
  addPartnerBenefit,
  createDefaultHousehold,
  listOwnedAccounts,
  moveAccountOwner,
  removePartner,
  removeOwnedAccount,
  removePartnerBenefit,
  setPrimaryUsPerson,
  updateHouseholdFields,
  updateOwnedAccount,
  updatePartner,
  updatePartnerBenefit,
} from "./household-edit";
import { createSoloHousehold } from "./household";
import type { Account, Benefit, Plan } from "@/types";

const acct = (id: string): Account => ({
  id,
  name: id,
  type: "cash",
  currency: "GBP",
  balance: 1,
  annualContribution: 0,
  expectedReturn: 0.01,
});

const benefit: Benefit = {
  id: "b1",
  name: "SP",
  kind: "uk-state-pension",
  enabled: true,
  startAge: 67,
  annualAmount: 1000,
  currency: "GBP",
  growthRate: 0,
};

function plan(): Plan {
  const base = createExamplePlan();
  const p: Plan = { ...base, accounts: [acct("a")] };
  return { ...p, household: createDefaultHousehold(p) };
}

describe("household editing helpers", () => {
  it("creates a partner defaulting to the primary's ages and US-person status, auto filing", () => {
    const p = plan();
    expect(p.household.partner!.currentAge).toBe(p.profile.currentAge);
    expect(p.household.partner!.isUsPerson).toBe(true);
    expect(p.household.primaryIsUsPerson).toBe(true);
    const nonUs = createDefaultHousehold({
      ...p,
      household: createSoloHousehold({ isUsPerson: false }),
      profile: { ...p.profile, isUsPerson: false },
    });
    expect(nonUs.partner!.isUsPerson).toBe(false);
    expect(nonUs.primaryIsUsPerson).toBe(false);
    expect(p.household.filingElection).toBe("auto");
    expect(p.household.survivorSpendingRatio).toBe(0.7);
  });

  it("adds accounts to the chosen owner only", () => {
    let p = addOwnedAccount(plan(), "partner", acct("q"));
    p = addOwnedAccount(p, "joint", acct("j"));
    expect(listOwnedAccounts(p).map((o) => [o.account.id, o.owner])).toEqual([
      ["a", "primary"],
      ["q", "partner"],
      ["j", "joint"],
    ]);
  });

  it("updates and removes an account wherever it lives", () => {
    let p = addOwnedAccount(plan(), "partner", acct("q"));
    p = updateOwnedAccount(p, "q", { balance: 99 });
    expect(p.household.partner!.accounts[0].balance).toBe(99);
    p = removeOwnedAccount(p, "q");
    expect(p.household.partner!.accounts).toEqual([]);
  });

  it("moves an account between owners and ignores no-op moves", () => {
    const p = plan();
    const moved = moveAccountOwner(p, "a", "joint");
    expect(moved.accounts).toEqual([]);
    expect(moved.household.jointAccounts.map((a) => a.id)).toEqual(["a"]);
    expect(moveAccountOwner(p, "a", "primary")).toBe(p);
    expect(moveAccountOwner(p, "missing", "joint")).toBe(p);
  });

  it("lists only the primary's accounts and ignores partner edits when there is no partner", () => {
    const single = removePartner(plan());
    expect(listOwnedAccounts(single)).toHaveLength(1);
    expect(updatePartner(single, { name: "x" })).toBe(single);
    expect(addPartnerBenefit(single, benefit)).toBe(single);
    expect(
      updateHouseholdFields(single, { primaryName: "x" }).household.primaryName,
    ).toBe("x");
  });

  it("adds a partner to a household of one", () => {
    const single = removePartner(plan());
    const added = addPartner(single);
    expect(added.household.partner).toBeDefined();
    expect(added.household.filingElection).toBe(
      single.household.filingElection,
    );
  });

  it("updates partner and household fields", () => {
    let p = updatePartner(plan(), { name: "Sam", isUsPerson: true });
    p = updateHouseholdFields(p, { filingElection: "mfs" });
    expect(p.household.partner!).toMatchObject({
      name: "Sam",
      isUsPerson: true,
    });
    expect(p.household.filingElection).toBe("mfs");
  });

  it("manages partner benefits", () => {
    let p = addPartnerBenefit(plan(), benefit);
    p = updatePartnerBenefit(p, "b1", { annualAmount: 5 });
    expect(p.household.partner!.benefits[0].annualAmount).toBe(5);
    p = removePartnerBenefit(p, "b1");
    expect(p.household.partner!.benefits).toEqual([]);
  });

  it("drops the partner and joint accounts when switching to just me", () => {
    const withJoint = addOwnedAccount(plan(), "joint", acct("j"));
    const single = removePartner(withJoint);
    expect(single.household.partner).toBeUndefined();
    expect(single.household.jointAccounts).toEqual([]);
  });

  it("sets the US-person flag on a household of one", () => {
    const p = setPrimaryUsPerson(removePartner(plan()), false);
    expect(p.profile.isUsPerson).toBe(false);
    expect(p.household.primaryIsUsPerson).toBe(false);
    expect(p.household.partner).toBeUndefined();
  });

  it("keeps the profile and household US-person flags in sync", () => {
    const fromProfile = setPrimaryUsPerson(plan(), false);
    expect(fromProfile.profile.isUsPerson).toBe(false);
    expect(fromProfile.household.primaryIsUsPerson).toBe(false);
    const fromHousehold = updateHouseholdFields(fromProfile, {
      primaryIsUsPerson: true,
    });
    expect(fromHousehold.profile.isUsPerson).toBe(true);
  });
});
