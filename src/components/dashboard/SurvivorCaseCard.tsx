import { useMemo, useState } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type { Plan } from "@/types";
import { isValidHousehold } from "@/lib/household";
import { formatCurrencyCompact } from "@/lib/formatting";
import {
  computeSurvivorCase,
  normaliseSurvivorInput,
  type SurvivorWho,
} from "@/lib/survivor-case";
import { NumberField } from "@/components/ui/NumberField";
import { PercentField } from "@/components/ui/PercentField";
import { SectionCard } from "@/components/ui/SectionCard";
import { SelectField } from "@/components/ui/SelectField";

type SurvivorCaseCardProps = {
  strings: LocaleStrings;
  plan: Plan;
  onSpendingRatioChange: (ratio: number) => void;
  /** Adds a partner and brings their editor into view. */
  onAddPartner: () => void;
};

const DEFAULT_DEATH_AGE = 80;

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}

export function SurvivorCaseCard({
  strings,
  plan,
  onSpendingRatioChange,
  onAddPartner,
}: SurvivorCaseCardProps) {
  const s = strings.survivor;
  const { household } = plan;
  const [deceased, setDeceased] = useState<SurvivorWho>("primary");
  const [deathAge, setDeathAge] = useState(DEFAULT_DEATH_AGE);

  const input = useMemo(() => ({ deceased, deathAge }), [deceased, deathAge]);
  const normalised = useMemo(
    () => normaliseSurvivorInput(plan, input),
    [plan, input],
  );
  const result = useMemo(() => computeSurvivorCase(plan, input), [plan, input]);

  const { partner } = household;
  if (!partner) {
    return (
      <SectionCard id="survivor-case" title={s.title}>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {s.noHousehold}
        </p>
        <button
          type="button"
          onClick={onAddPartner}
          className="mt-3 min-h-11 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {s.addPartner}
        </button>
      </SectionCard>
    );
  }
  if (!isValidHousehold(plan)) {
    return (
      <SectionCard id="survivor-case" title={s.title}>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {s.invalidHousehold}
        </p>
      </SectionCard>
    );
  }

  const currency = plan.profile.reportingCurrency;
  const money = (value: number) => formatCurrencyCompact(value, currency);
  const primaryName = household.primaryName || strings.household.owners.primary;
  const partnerName = partner.name || strings.household.owners.partner;
  const names = {
    primary: primaryName,
    partner: partnerName,
  } satisfies Record<SurvivorWho, string>;
  const deceasedName = names[deceased];
  const survivorName = deceased === "primary" ? partnerName : primaryName;

  return (
    <SectionCard id="survivor-case" title={s.title}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{s.intro}</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SelectField
            label={s.whoLabel}
            value={deceased}
            options={[
              { value: "primary", label: primaryName },
              { value: "partner", label: partnerName },
            ]}
            onChange={setDeceased}
          />
          <NumberField
            label={s.deathAgeLabel}
            hint={s.deathAgeHint}
            value={normalised ? deathAge : DEFAULT_DEATH_AGE}
            min={1}
            max={120}
            onChange={setDeathAge}
          />
          <PercentField
            label={s.ratioLabel}
            hint={s.ratioHint}
            value={household.survivorSpendingRatio}
            min={0}
            max={100}
            onChange={onSpendingRatioChange}
          />
        </div>

        {!result || !normalised ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {s.unavailable}
          </p>
        ) : (
          <Result
            strings={strings}
            result={result}
            money={money}
            deceasedName={deceasedName}
            survivorName={survivorName}
          />
        )}
      </div>
    </SectionCard>
  );
}

function Result({
  strings,
  result,
  money,
  deceasedName,
  survivorName,
}: {
  strings: LocaleStrings;
  result: NonNullable<ReturnType<typeof computeSurvivorCase>>;
  money: (value: number) => string;
  deceasedName: string;
  survivorName: string;
}) {
  const s = strings.survivor;
  const first = result.firstSurvivorYear;
  const isShort = result.difference !== null && result.difference < 0;
  const values = {
    name: deceasedName,
    survivor: survivorName,
    age: String(result.deathAge),
    number: money(result.requiredPot),
    amount:
      result.difference === null ? "" : money(Math.abs(result.difference)),
  };
  const verdict =
    result.difference === null
      ? s.verdictNoBalance
      : isShort
        ? s.verdictShort
        : s.verdictAhead;

  return (
    <div className="flex flex-col gap-4" data-testid="survivor-result">
      <div>
        <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
          {s.numberLabel}
        </p>
        <div className="flex flex-wrap items-baseline gap-3">
          <p
            className="text-3xl font-bold text-zinc-900 dark:text-zinc-100"
            data-testid="survivor-required-pot"
          >
            {money(result.requiredPot)}
          </p>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
            {s.afterTaxBadge}
          </span>
        </div>
        <p
          className="mt-1 text-sm text-zinc-600 dark:text-zinc-400"
          data-testid="survivor-both-live"
        >
          {fill(s.bothLive, { amount: money(result.bothLiveRequiredPot) })}
        </p>
        <p
          className="mt-2 text-base text-zinc-800 dark:text-zinc-200"
          data-testid="survivor-verdict"
        >
          {fill(verdict, values)}
        </p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {result.survivorYears > 0
            ? fill(s.survivorYears, {
                survivor: survivorName,
                years: String(result.survivorYears),
                age: String(result.survivorStartAge),
              })
            : s.noSurvivorYears}
        </p>
      </div>

      {first && (
        <div
          className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800"
          data-testid="survivor-first-year"
        >
          <p className="font-medium text-zinc-900 dark:text-zinc-100">
            {s.firstYearTitle}
          </p>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-zinc-700 dark:text-zinc-300">
            <dt>{s.spending}</dt>
            <dd>{money(first.spending)}</dd>
            <dt>{s.benefits}</dt>
            <dd>{money(first.benefits)}</dd>
            <dt>{s.topUp}</dt>
            <dd data-testid="survivor-top-up">{money(first.inheritedTopUp)}</dd>
            {first.tax && (
              <>
                <dt>{s.grossWithdrawal}</dt>
                <dd>{money(first.tax.grossWithdrawal)}</dd>
                <dt>{s.ukTax}</dt>
                <dd>{money(first.tax.ukTax)}</dd>
                <dt>{s.usTax}</dt>
                <dd>{money(first.tax.usTax)}</dd>
              </>
            )}
          </dl>
          <p className="mt-2" data-testid="survivor-filing">
            {first.tax
              ? first.tax.usFilingStatus === "single"
                ? s.filing
                : s.filingNone
              : s.stillWorking}
          </p>
        </div>
      )}

      <details
        className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800"
        data-testid="survivor-disclosure"
      >
        <summary className="cursor-pointer font-medium text-zinc-900 dark:text-zinc-100">
          {s.disclosureSummary}
        </summary>
        <div className="mt-3 flex flex-col gap-2 text-zinc-700 dark:text-zinc-300">
          <p>
            {s.taxYears}: {result.taxYearLabel}
          </p>
          <ul className="list-disc pl-5">
            {result.assumptions.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}
