import { useMemo } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type { Plan } from "@/types";
import { formatCurrencyCompact } from "@/lib/formatting";
import {
  computeHeadlineFigures,
  getTaxAssumptionStatus,
  type HeadlineBasis,
} from "@/lib/headline";
import { solveRequiredPortfolio } from "@/lib/required-portfolio";
import {
  solveTaxAwareRequiredPortfolio,
  type TaxAwareResult,
} from "@/lib/tax-aware-solver";
import { SectionCard } from "@/components/ui/SectionCard";
import { DualCurrencyHeadline } from "./DualCurrencyHeadline";

type HeadlineCardProps = {
  strings: LocaleStrings;
  plan: Plan;
  /** Nominal projected balance at retirement, if available. */
  balanceAtRetirement: number | null;
  /** Success probability of the current plan (0–1) from the full Monte Carlo run. */
  planSuccessProbability: number;
  /** Solve for the pot needed after UK/US tax (NEXT_PUBLIC_FF_TAX_AWARE_SOLVER). Defaults to off. */
  taxAware?: boolean;
  basis: HeadlineBasis;
  onBasisChange: (basis: HeadlineBasis) => void;
  /** Show the number in both GBP and USD with an editable FX rate (NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE). */
  onGbpPerUsdChange?: (gbpPerUsd: number) => void;
};

const percent = (value: number) => `${Math.round(value * 100)}%`;

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}

export function HeadlineCard({
  strings,
  plan,
  balanceAtRetirement,
  planSuccessProbability,
  taxAware = false,
  basis,
  onBasisChange,
  onGbpPerUsdChange,
}: HeadlineCardProps) {
  const s = strings.headline;
  const currency = plan.profile.reportingCurrency;
  const tax = useMemo(
    () => (taxAware ? solveTaxAwareRequiredPortfolio(plan) : null),
    [plan, taxAware],
  );
  const result = useMemo(
    () => (taxAware ? tax : solveRequiredPortfolio(plan)),
    [plan, taxAware, tax],
  );
  const taxStatus = useMemo(() => getTaxAssumptionStatus(), []);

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
  const t = strings.headline.taxAware;
  const unverified =
    taxStatus.hasUnverifiedFigures || (tax?.usesUnverifiedFigures ?? false);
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
              {tax ? t.afterTaxBadge : s.beforeTaxBadge}
            </span>
          </div>
          <p
            className="mt-2 text-base text-zinc-800 dark:text-zinc-200"
            data-testid="headline-verdict"
          >
            {fill(verdict, verdictValues)}
          </p>
        </div>

        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          data-testid="tax-caveat"
        >
          {tax ? (
            <>
              <p className="font-semibold">{t.noteTitle}</p>
              <p className="mt-1">
                {fill(t.note, {
                  spending: money(tax.firstYear.netSpending),
                  preTax: money(tax.preTaxRequiredPot),
                })}
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold">{s.taxCaveatTitle}</p>
              <p className="mt-1">{s.taxCaveat}</p>
            </>
          )}
        </div>

        {onGbpPerUsdChange && (
          <DualCurrencyHeadline
            strings={strings}
            amount={figures.requiredPot}
            currency={currency}
            gbpPerUsd={plan.assumptions.gbpPerUsd}
            onGbpPerUsdChange={onGbpPerUsdChange}
          />
        )}

        {tax && (
          <TaxBreakdown
            strings={strings}
            tax={tax}
            money={money}
            unverified={unverified}
          />
        )}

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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {s.targetChanceLabel}
            </p>
            <p
              className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100"
              data-testid="target-chance"
            >
              {percent(result.threshold)}
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {s.targetChanceHelp}
            </p>
          </div>
        </div>

        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {s.ruleOfThumb}: {s.rule4} {money(result.rule4Percent)} · {s.rule35}{" "}
          {money(result.rule3_5Percent)}
        </p>

        <details
          className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800"
          data-testid="assumptions-disclosure"
        >
          <summary className="cursor-pointer font-medium text-zinc-900 dark:text-zinc-100">
            {s.assumptionsSummary}{" "}
            <span
              className={[
                "ml-2 rounded-full px-2 py-0.5 text-xs font-semibold",
                unverified
                  ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
                  : "bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-200",
              ].join(" ")}
            >
              {unverified
                ? s.assumptionsUnverifiedBadge
                : s.assumptionsVerifiedBadge}
            </span>
          </summary>
          <div className="mt-3 flex flex-col gap-2 text-zinc-700 dark:text-zinc-300">
            <p>
              {s.assumptionsTaxYears}: {taxStatus.taxYearLabel}
            </p>
            <p>
              {tax
                ? unverified
                  ? t.unverified
                  : t.verified
                : taxStatus.hasUnverifiedFigures
                  ? s.assumptionsUnverified
                  : s.assumptionsVerified}
            </p>
            {tax && (
              <ul className="list-disc pl-5" data-testid="tax-assumptions">
                {tax.assumptions.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            )}
            <ul className="list-disc pl-5">
              {s.assumptionsPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </details>
      </div>
    </SectionCard>
  );
}

const FILING_LABEL = {
  mfj: "filingMfj",
  mfs: "filingMfs",
} as const;

function TaxBreakdown({
  strings,
  tax,
  money,
  unverified,
}: {
  strings: LocaleStrings;
  tax: TaxAwareResult;
  money: (value: number) => string;
  unverified: boolean;
}) {
  const t = strings.headline.taxAware;
  const { firstYear, filing } = tax;
  return (
    <div className="flex flex-col gap-3" data-testid="tax-breakdown">
      {unverified && (
        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          data-testid="tax-unverified"
        >
          <p className="font-semibold">{t.unverifiedTitle}</p>
          <p className="mt-1">{t.unverified}</p>
        </div>
      )}
      <div className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          {t.breakdownTitle}
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-zinc-700 dark:text-zinc-300">
          <dt>{t.stateBenefits}</dt>
          <dd>{money(firstYear.stateBenefitsGross)}</dd>
          <dt>{t.grossWithdrawal}</dt>
          <dd data-testid="gross-withdrawal">
            {money(firstYear.grossWithdrawal)}
          </dd>
          <dt>{t.ukTax}</dt>
          <dd>{money(firstYear.ukTax)}</dd>
          <dt>{t.usTax}</dt>
          <dd>{money(firstYear.usResidualTax)}</dd>
          <dt>{t.grossUp}</dt>
          <dd>×{tax.grossUpFactor.toFixed(2)}</dd>
        </dl>
      </div>
      <div
        className="rounded-xl border border-zinc-200 p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:text-zinc-300"
        data-testid="tax-filing"
      >
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          {t.filingTitle}
        </p>
        {filing.applied === "none" ? (
          <p className="mt-1">{t.filingNone}</p>
        ) : (
          <>
            <p className="mt-1">
              {fill(t.filingApplied, {
                status: t[FILING_LABEL[filing.applied]],
              })}
              {" · "}
              {fill(t.filingElection, {
                election:
                  filing.requested === "mfj"
                    ? t.filingMfj
                    : filing.requested === "mfs"
                      ? t.filingMfs
                      : t.filingAuto,
              })}
            </p>
            {filing.mfjResidualUs !== null && filing.mfsResidualUs !== null && (
              <p className="mt-1">
                {fill(t.filingCompare, {
                  mfj: money(filing.mfjResidualUs),
                  mfs: money(filing.mfsResidualUs),
                })}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
