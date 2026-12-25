"use client";

import { useState } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type {
  EmploymentStatus,
  FilingElection,
  Household,
  HouseholdMember,
  Plan,
} from "@/types";
import { CheckboxField } from "@/components/ui/CheckboxField";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { NumberField } from "@/components/ui/NumberField";
import { PercentField } from "@/components/ui/PercentField";
import { SectionCard } from "@/components/ui/SectionCard";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";

type HouseholdSectionProps = {
  strings: LocaleStrings;
  plan: Plan;
  onEnable: () => void;
  onDisable: () => void;
  onHouseholdChange: (
    changes: Partial<Omit<Household, "partner" | "jointAccounts">>,
  ) => void;
  onPartnerChange: (
    changes: Partial<Omit<HouseholdMember, "accounts" | "benefits">>,
  ) => void;
};

const EMPLOYMENT: EmploymentStatus[] = [
  "employed",
  "self-employed",
  "retired",
  "not-working",
];
const FILING: FilingElection[] = ["auto", "mfj", "mfs"];

export function HouseholdSection({
  strings,
  plan,
  onEnable,
  onDisable,
  onHouseholdChange,
  onPartnerChange,
}: HouseholdSectionProps) {
  const s = strings.household;
  const { household } = plan;
  const [confirmRemove, setConfirmRemove] = useState(false);

  const employmentOptions = EMPLOYMENT.map((value) => ({
    value,
    label: s.employmentOptions[value],
  }));
  const modeOptions = [
    { value: "single", label: s.justMe },
    { value: "couple", label: s.meAndPartner },
  ] as const;

  const retiresIn = (current: number, retirement: number) => {
    const years = retirement - current;
    return years > 0 ? `${s.retiresIn} ${years} ${s.years}` : s.retiresNow;
  };

  return (
    <SectionCard id="household" title={s.title}>
      <div className="flex flex-col gap-5">
        <SelectField
          label={s.modeLabel}
          value={household ? "couple" : "single"}
          options={modeOptions}
          onChange={(mode) => {
            if (mode === "couple") onEnable();
            else if (household) setConfirmRemove(true);
          }}
        />

        {household && (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <fieldset className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <legend className="px-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {s.you}
                </legend>
                <TextField
                  label={s.yourName}
                  value={household.primaryName ?? ""}
                  onChange={(primaryName) => onHouseholdChange({ primaryName })}
                />
                <SelectField
                  label={s.employment}
                  value={household.primaryEmployment}
                  options={employmentOptions}
                  onChange={(primaryEmployment) =>
                    onHouseholdChange({ primaryEmployment })
                  }
                />
                <CheckboxField
                  label={s.usPerson}
                  checked={household.primaryIsUsPerson ?? false}
                  onChange={(primaryIsUsPerson) =>
                    onHouseholdChange({ primaryIsUsPerson })
                  }
                />
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {retiresIn(
                    plan.profile.currentAge,
                    plan.profile.retirementAge,
                  )}
                  . {s.primaryIncomeHint}
                </p>
              </fieldset>

              <fieldset className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <legend className="px-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {s.partner}
                </legend>
                <TextField
                  label={s.partnerName}
                  value={household.partner.name}
                  onChange={(name) => onPartnerChange({ name })}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <NumberField
                    label={s.currentAge}
                    value={household.partner.currentAge}
                    min={0}
                    max={120}
                    onChange={(currentAge) => onPartnerChange({ currentAge })}
                  />
                  <NumberField
                    label={s.retirementAge}
                    value={household.partner.retirementAge}
                    min={0}
                    max={120}
                    onChange={(retirementAge) =>
                      onPartnerChange({ retirementAge })
                    }
                  />
                  <NumberField
                    label={s.planningAge}
                    value={household.partner.planningAge}
                    min={0}
                    max={130}
                    onChange={(planningAge) => onPartnerChange({ planningAge })}
                  />
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {retiresIn(
                    household.partner.currentAge,
                    household.partner.retirementAge,
                  )}
                </p>
                <SelectField
                  label={s.employment}
                  value={household.partner.employment}
                  options={employmentOptions}
                  onChange={(employment) => onPartnerChange({ employment })}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
                  <NumberField
                    label={s.partnerIncome}
                    value={household.partner.takeHomeIncome.amount}
                    currency={household.partner.takeHomeIncome.currency}
                    min={0}
                    step={500}
                    onChange={(amount) =>
                      onPartnerChange({
                        takeHomeIncome: {
                          ...household.partner.takeHomeIncome,
                          amount,
                        },
                      })
                    }
                  />
                  <SelectField
                    label={strings.cashFlow.currency}
                    value={household.partner.takeHomeIncome.currency}
                    options={[
                      { value: "GBP", label: "GBP (£)" },
                      { value: "USD", label: "USD ($)" },
                    ]}
                    onChange={(currency) =>
                      onPartnerChange({
                        takeHomeIncome: {
                          ...household.partner.takeHomeIncome,
                          currency,
                        },
                      })
                    }
                  />
                </div>
                <CheckboxField
                  label={s.usPerson}
                  checked={household.partner.isUsPerson ?? false}
                  onChange={(isUsPerson) => onPartnerChange({ isUsPerson })}
                />
              </fieldset>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label={s.filingElection}
                hint={s.filingHint}
                value={household.filingElection ?? "auto"}
                options={FILING.map((value) => ({
                  value,
                  label: s.filingOptions[value],
                }))}
                onChange={(filingElection) =>
                  onHouseholdChange({ filingElection })
                }
              />
              <PercentField
                label={s.survivorRatio}
                hint={s.survivorHint}
                value={household.survivorSpendingRatio}
                min={0}
                max={100}
                decimalPlaces={0}
                onChange={(survivorSpendingRatio) =>
                  onHouseholdChange({ survivorSpendingRatio })
                }
              />
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {s.householdNote}
            </p>
          </>
        )}
      </div>
      <ConfirmDialog
        open={confirmRemove}
        title={s.removeTitle}
        body={s.removeBody}
        confirmLabel={strings.data.confirm}
        cancelLabel={strings.data.cancel}
        onConfirm={() => {
          onDisable();
          setConfirmRemove(false);
        }}
        onCancel={() => setConfirmRemove(false)}
      />
    </SectionCard>
  );
}
