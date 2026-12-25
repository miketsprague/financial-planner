import type { LocaleStrings } from "@/locales/en-GB";
import type { Plan } from "@/types";
import { formatCurrencyCompact } from "@/lib/formatting";
import { computeHeadlineFigures, type HeadlineBasis } from "@/lib/headline";
import type { TaxAwareResult } from "@/lib/tax-aware-solver";
import { SectionCard } from "@/components/ui/SectionCard";

type HeadlineCardProps = {
  strings: LocaleStrings;
  plan: Plan;
  /** Nominal projected balance at retirement, if available. */
  balanceAtRetirement: number | null;
  /** Success probability of the current plan (0–1) from the full Monte Carlo run. */
  planSuccessProbability: number;
  basis: HeadlineBasis;
  onBasisChange: (basis: HeadlineBasis) => void;
  /** The after-tax solve shared with `HeadlineDetails`; null when the plan cannot be solved. */
  solved: TaxAwareResult | null;
};

export const percent = (value: number) => `${Math.round(value * 100)}%`;

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}

/** The answer block: pot needed, on track for, gap or surplus, and chance of success. */
export function HeadlineCard({
  strings,
  plan,
  balanceAtRetirement,
  planSuccessProbability,
  basis,
  onBasisChange,
  solved,
}: HeadlineCardProps) {
  const s = strings.headline;
  const currency = plan.profile.reportingCurrency;
  const result = solved;

  if (!result) {
    return (
      <SectionCard id="your-number" title={s.title}>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {s.unavailable}
        </p>
      </SectionCard>
    );
  }

  const figures = computeHeadlineFigures(
    plan,
    result.requiredPot,
    balanceAtRetirement,
    basis,
  );
  const money = (value: number) => formatCurrencyCompact(value, currency);
  const isShort = figures.difference !== null && figures.difference < 0;
  const verdictValues = {
    planChance: percent(planSuccessProbability),
    target: percent(result.threshold),
    number: money(figures.requiredPot),
    amount:
      figures.difference === null ? "" : money(Math.abs(figures.difference)),
  };
  const verdict =
    figures.difference === null
      ? s.verdictNoBalance
      : isShort
        ? s.verdictShort
        : s.verdictAhead;

  return (
    <SectionCard id="your-number" title={s.title}>
      <div className="flex flex-col gap-5">
        <div>
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            {s.requiredPotLabel}
          </p>
          <div className="flex flex-wrap items-baseline gap-3">
            <p
              className="text-5xl font-bold text-zinc-900 dark:text-zinc-100"
              data-testid="required-pot"
            >
              {money(figures.requiredPot)}
            </p>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
              {s.taxAware.afterTaxBadge}
            </span>
          </div>
          <p
            className="mt-2 text-base text-zinc-800 dark:text-zinc-200"
            data-testid="headline-verdict"
          >
            {fill(verdict, verdictValues)}
          </p>
          <p
            role="note"
            className="mt-2 text-sm text-zinc-700 dark:text-zinc-300"
            data-testid="advisor-disclosure"
          >
            <span className="font-semibold">{strings.advisor.title}.</span>{" "}
            {strings.advisor.body}
          </p>
          <p className="mt-1 text-sm">
            <a
              href="#calculation"
              className="text-blue-700 underline dark:text-blue-400"
            >
              {s.seeCalculation}
            </a>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {s.onTrackFor}
            </p>
            <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {figures.projected === null ? "—" : money(figures.projected)}
            </p>
          </div>
          <div
            className={[
              "rounded-xl border p-4",
              isShort
                ? "border-amber-200 text-amber-800 dark:border-amber-900 dark:text-amber-300"
                : "border-green-200 text-green-800 dark:border-green-900 dark:text-green-300",
            ].join(" ")}
          >
            <p className="text-sm">{isShort ? s.shortBy : s.aheadBy}</p>
            <p className="text-2xl font-semibold" data-testid="gap-surplus">
              {figures.difference === null
                ? "—"
                : money(Math.abs(figures.difference))}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {s.planChanceLabel}
            </p>
            <p
              className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100"
              data-testid="plan-chance"
            >
              {percent(planSuccessProbability)}
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {s.planChanceHelp}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label={s.basisLabel}
          className="flex flex-wrap items-center gap-2"
        >
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            {s.basisLabel}
          </span>
          {(
            [
              ["todays", s.basisTodays],
              ["nominal", s.basisNominal],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={basis === value}
              onClick={() => onBasisChange(value)}
              className={[
                "rounded-full border px-3 py-1 text-sm font-medium",
                basis === value
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          {basis === "todays" ? s.basisTodaysNote : s.basisNominalNote}
        </p>
      </div>
    </SectionCard>
  );
}
