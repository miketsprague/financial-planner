import { useMemo } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type { Plan } from "@/types";
import { todaysMoneyValue } from "@/lib/calculations";
import { formatCurrencyCompact } from "@/lib/formatting";
import { solveRequiredPortfolio } from "@/lib/required-portfolio";
import { SectionCard } from "@/components/ui/SectionCard";

type YourNumberCardProps = {
  strings: LocaleStrings;
  plan: Plan;
  /** Nominal projected balance at retirement, if available. */
  balanceAtRetirement: number | null;
};

export function YourNumberCard({
  strings,
  plan,
  balanceAtRetirement,
}: YourNumberCardProps) {
  const s = strings.yourNumber;
  const currency = plan.profile.reportingCurrency;
  const result = useMemo(() => solveRequiredPortfolio(plan), [plan]);

  if (!result) {
    return (
      <SectionCard id="your-number" title={s.title}>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {s.unavailable}
        </p>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {s.taxNotice}
        </p>
      </SectionCard>
    );
  }

  const projectedToday =
    balanceAtRetirement === null
      ? null
      : todaysMoneyValue(
          balanceAtRetirement,
          plan.assumptions.inflationRate,
          plan.profile.retirementAge - plan.profile.currentAge,
        );
  const difference =
    projectedToday === null ? null : projectedToday - result.requiredPot;
  const percent = (value: number) => `${Math.round(value * 100)}%`;

  return (
    <SectionCard id="your-number" title={s.title}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {s.requiredPot}
          </p>
          <p
            className="text-4xl font-bold text-zinc-900 dark:text-zinc-100"
            data-testid="required-pot"
          >
            {formatCurrencyCompact(result.requiredPot, currency)}
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {s.successAtNumber}: {percent(result.successProbability)} (
            {s.threshold}: {percent(result.threshold)})
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {s.projected}
            </p>
            <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {projectedToday === null
                ? "—"
                : formatCurrencyCompact(projectedToday, currency)}
            </p>
          </div>
          <div
            className={[
              "rounded-xl border p-4",
              difference !== null && difference < 0
                ? "border-amber-200 text-amber-800 dark:border-amber-900 dark:text-amber-300"
                : "border-green-200 text-green-800 dark:border-green-900 dark:text-green-300",
            ].join(" ")}
          >
            <p className="text-xs">
              {difference !== null && difference < 0 ? s.gap : s.surplus}
            </p>
            <p className="text-2xl font-semibold" data-testid="gap-surplus">
              {difference === null
                ? "—"
                : formatCurrencyCompact(Math.abs(difference), currency)}
            </p>
          </div>
        </div>

        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {s.ruleOfThumb}: {s.rule4}{" "}
          {formatCurrencyCompact(result.rule4Percent, currency)} · {s.rule35}{" "}
          {formatCurrencyCompact(result.rule3_5Percent, currency)}
        </p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {s.todaysMoney} {s.taxNotice}
        </p>
      </div>
    </SectionCard>
  );
}
