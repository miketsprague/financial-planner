"use client";

import { useCallback } from "react";
import type { Account, AccountOwner, Benefit, Plan } from "@/types";
import { generateId } from "@/lib/example-plan";
import {
  addOwnedAccount,
  addPartnerBenefit,
  createDefaultHousehold,
  moveAccountOwner,
  removeHousehold,
  removeOwnedAccount,
  removePartnerBenefit,
  updateHouseholdFields,
  updateOwnedAccount,
  updatePartner,
  updatePartnerBenefit,
} from "@/lib/household-edit";

type Updater = (updater: (prev: Plan) => Plan) => void;

/** Owner-aware editing callbacks for a plan with an optional household. */
export function useHouseholdActions(updatePlan: Updater) {
  const enableHousehold = useCallback(
    () =>
      updatePlan((prev) =>
        prev.household
          ? prev
          : { ...prev, household: createDefaultHousehold(prev) },
      ),
    [updatePlan],
  );
  const disableHousehold = useCallback(
    () => updatePlan(removeHousehold),
    [updatePlan],
  );
  const updateHousehold = useCallback(
    (changes: Parameters<typeof updateHouseholdFields>[1]) =>
      updatePlan((prev) => updateHouseholdFields(prev, changes)),
    [updatePlan],
  );
  const updatePartnerFields = useCallback(
    (changes: Parameters<typeof updatePartner>[1]) =>
      updatePlan((prev) => updatePartner(prev, changes)),
    [updatePlan],
  );
  const addAccount = useCallback(
    () =>
      updatePlan((prev) =>
        addOwnedAccount(prev, "primary", {
          id: generateId("account"),
          name: "New account",
          type: "cash",
          currency: prev.profile.reportingCurrency,
          balance: 0,
          annualContribution: 0,
          expectedReturn: 0.03,
        }),
      ),
    [updatePlan],
  );
  const updateAccount = useCallback(
    (id: string, changes: Partial<Omit<Account, "id">>) =>
      updatePlan((prev) => updateOwnedAccount(prev, id, changes)),
    [updatePlan],
  );
  const removeAccount = useCallback(
    (id: string) => updatePlan((prev) => removeOwnedAccount(prev, id)),
    [updatePlan],
  );
  const changeAccountOwner = useCallback(
    (id: string, owner: AccountOwner) =>
      updatePlan((prev) => moveAccountOwner(prev, id, owner)),
    [updatePlan],
  );
  const addBenefit = useCallback(
    () =>
      updatePlan((prev) =>
        addPartnerBenefit(prev, {
          id: generateId("benefit"),
          name: "New benefit",
          kind: "other",
          enabled: true,
          startAge:
            prev.household?.partner.retirementAge ?? prev.profile.retirementAge,
          annualAmount: 0,
          currency: prev.profile.reportingCurrency,
          growthRate: 0.02,
        }),
      ),
    [updatePlan],
  );
  const updateBenefit = useCallback(
    (id: string, changes: Partial<Omit<Benefit, "id">>) =>
      updatePlan((prev) => updatePartnerBenefit(prev, id, changes)),
    [updatePlan],
  );
  const removeBenefit = useCallback(
    (id: string) => updatePlan((prev) => removePartnerBenefit(prev, id)),
    [updatePlan],
  );

  return {
    enableHousehold,
    disableHousehold,
    updateHousehold,
    updatePartnerFields,
    addAccount,
    updateAccount,
    removeAccount,
    changeAccountOwner,
    addBenefit,
    updateBenefit,
    removeBenefit,
  };
}
