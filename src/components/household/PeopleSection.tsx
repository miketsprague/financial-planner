"use client";

import { useState } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type {
  EmploymentStatus,
  FilingElection,
  Household,
  HouseholdMember,
  Plan,
  Profile,
} from "@/types";
import { isValidProjectionProfile } from "@/lib/calculations";
import { CheckboxField } from "@/components/ui/CheckboxField";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { NumberField } from "@/components/ui/NumberField";
import { PercentField } from "@/components/ui/PercentField";
import { SectionCard } from "@/components/ui/SectionCard";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";

type PeopleSectionProps = {
  strings: LocaleStrings;
  plan: Plan;
  onProfileChange: (changes: Partial<Profile>) => void;
  onEnable: () => void;
  onDisable: () => void;
  onHouseholdChange: (
    changes: Partial<Omit<Household, "partner" | "jointAccounts">>,
  ) => void;
  onPartnerChange: (
    changes: Partial<Omit<HouseholdMember, "accounts" | "benefits">>,
  ) => void;
};

type AgeChanges = Partial<
  Record<"currentAge" | "retirementAge" | "planningAge", number>
>;

type PersonFields = {
  legend: string;
  /** Undefined hides the field: shown only once there is a partner to tell apart from. */
  name?: { label: string; value: string; onChange: (value: string) => void };
  employment?: {
    value: EmploymentStatus;
    onChange: (value: EmploymentStatus) => void;
  };
  currentAge: number;
  retirementAge: number;
  planningAge: number;
  usPerson: boolean;
  onAges: (changes: AgeChanges) => void;
  onUsPerson: (value: boolean) => void;
};

const EMPLOYMENT: EmploymentStatus[] = [
  "employed",
  "self-employed",
  "retired",
  "not-working",
];
const FILING: FilingElection[] = ["auto", "mfj", "mfs"];
const CURRENCY_OPTIONS = [
  { value: "GBP", label: "GBP (£)" },
  { value: "USD", label: "USD ($)" },
] as const;

function PersonCard({
  strings,
  person,
}: {
  strings: LocaleStrings;
  person: PersonFields;
}) {
  const s = strings.household;
  const hints = strings.profile.hints;
  const years = person.retirementAge - person.currentAge;
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <legend className="px-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        {person.legend}
      </legend>
      {person.name && (
        <TextField
          label={person.name.label}
          value={person.name.value}
          onChange={person.name.onChange}
        />
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <NumberField
          label={s.currentAge}
          hint={hints.currentAge}
          value={person.currentAge}
          min={0}
          max={120}
          onChange={(currentAge) => person.onAges({ currentAge })}
        />
        <NumberField
          label={s.retirementAge}
          hint={hints.retirementAge}
          value={person.retirementAge}
          min={0}
          max={120}
          onChange={(retirementAge) => person.onAges({ retirementAge })}
        />
        <NumberField
          label={s.planningAge}
          hint={hints.planningAge}
          value={person.planningAge}
          min={0}
          max={130}
          onChange={(planningAge) => person.onAges({ planningAge })}
        />
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        {years > 0 ? `${s.retiresIn} ${years} ${s.years}` : s.retiresNow}
      </p>
      {person.employment && (
        <SelectField
          label={s.employment}
          value={person.employment.value}
          options={EMPLOYMENT.map((value) => ({
            value,
            label: s.employmentOptions[value],
          }))}
          onChange={person.employment.onChange}
        />
      )}
      <CheckboxField
        label={s.usPerson}
        hint={hints.usPerson}
        checked={person.usPerson}
        onChange={person.onUsPerson}
      />
    </fieldset>
  );
}

/** "Who is in the plan?": one identical card per person, then plan-wide settings. */
export function PeopleSection({
  strings,
  plan,
  onProfileChange,
  onEnable,
  onDisable,
  onHouseholdChange,
  onPartnerChange,
}: PeopleSectionProps) {
  const s = strings.household;
  const { profile, household } = plan;
  const [confirmRemove, setConfirmRemove] = useState(false);
  const isValid = isValidProjectionProfile(profile);
  const { partner } = household;

  const you: PersonFields = {
    legend: s.you,
    name: partner && {
      label: s.yourName,
      value: household.primaryName ?? "",
      onChange: (primaryName) => onHouseholdChange({ primaryName }),
    },
    employment: partner && {
      value: household.primaryEmployment,
      onChange: (primaryEmployment) => onHouseholdChange({ primaryEmployment }),
    },
    currentAge: profile.currentAge,
    retirementAge: profile.retirementAge,
    planningAge: profile.planningAge,
    usPerson: household.primaryIsUsPerson ?? profile.isUsPerson ?? false,
    onAges: onProfileChange,
    onUsPerson: (isUsPerson) => onProfileChange({ isUsPerson }),
  };

  return (
    <SectionCard id="household" title={s.title}>
      <div className="flex flex-col gap-5">
        <SelectField
          label={s.modeLabel}
          value={partner ? "couple" : "single"}
          options={[
            { value: "single", label: s.justMe },
            { value: "couple", label: s.meAndPartner },
          ]}
          onChange={(mode) => {
            if (mode === "couple") onEnable();
            else if (partner) setConfirmRemove(true);
          }}
        />

        <div
          className={[
            "grid grid-cols-1 gap-6",
            partner ? "lg:grid-cols-2" : "",
          ].join(" ")}
        >
          <PersonCard strings={strings} person={you} />
          {partner && (
            <PersonCard
              strings={strings}
              person={{
                legend: s.partner,
                name: {
                  label: s.partnerName,
                  value: partner.name,
                  onChange: (name) => onPartnerChange({ name }),
                },
                employment: {
                  value: partner.employment,
                  onChange: (employment) => onPartnerChange({ employment }),
                },
                currentAge: partner.currentAge,
                retirementAge: partner.retirementAge,
                planningAge: partner.planningAge,
                usPerson: partner.isUsPerson ?? false,
                onAges: onPartnerChange,
                onUsPerson: (isUsPerson) => onPartnerChange({ isUsPerson }),
              }}
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label={strings.profile.reportingCurrency}
            hint={strings.profile.hints.reportingCurrency}
            value={profile.reportingCurrency}
            options={CURRENCY_OPTIONS}
            onChange={(reportingCurrency) =>
              onProfileChange({ reportingCurrency })
            }
          />
          <NumberField
            label={strings.profile.yearsUKResident}
            hint={strings.profile.hints.yearsUKResident}
            value={profile.yearsUKResident}
            min={0}
            max={100}
            onChange={(yearsUKResident) => onProfileChange({ yearsUKResident })}
          />
          {partner && (
            <>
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
            </>
          )}
        </div>

        {!isValid && (
          <p
            role="alert"
            className="text-sm font-medium text-red-600 dark:text-red-400"
          >
            {strings.profile.errors.order} {strings.profile.errors.span}
          </p>
        )}
        {partner && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {s.householdNote}
          </p>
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
