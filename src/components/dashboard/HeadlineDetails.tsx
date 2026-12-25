import { useEffect, useMemo, useRef } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type { Plan } from "@/types";
import { formatCurrencyCompact } from "@/lib/formatting";
import {
  computeHeadlineFigures,
  getTaxAssumptionStatus,
  type HeadlineBasis,
} from "@/lib/headline";
import type { TaxAwareResult } from "@/lib/tax-aware-solver";
import type { HeadlineSolve } from "@/hooks/useHeadlineSolve";
import { DualCurrencyHeadline } from "./DualCurrencyHeadline";
import { fill, percent } from "./HeadlineCard";

type HeadlineDetailsProps = {
  strings: LocaleStrings;
  plan: Plan;
  balanceAtRetirement: number | null;
  basis: HeadlineBasis;
  solved: HeadlineSolve;
  /** Show the number in both GBP and USD with an editable FX rate (NEXT_PUBLIC_FF_DUAL_CURRENCY_HEADLINE). */
  onGbpPerUsdChange?: (gbpPerUsd: number) => void;
};

/** The workings behind the headline: tax, exchange rate and assumptions. Collapsed by default. */
export function HeadlineDetails({
  strings,
  plan,
  balanceAtRetirement,
  basis,
  solved,
  onGbpPerUsdChange,
}: HeadlineDetailsProps) {
  const s = strings.headline;
  const t = s.taxAware;
  const currency = plan.profile.reportingCurrency;
  const { tax, result } = solved;
  const detailsRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    // The "How is this calculated?" link targets this collapsed panel, so open it.
    const openIfTargeted = () => {
      if (window.location.hash === "#calculation" && detailsRef.current)
        detailsRef.current.open = true;
    };
    openIfTargeted();
    window.addEventListener("hashchange", openIfTargeted);
    return () => window.removeEventListener("hashchange", openIfTargeted);
  }, []);
  const taxStatus = useMemo(() => getTaxAssumptionStatus(), []);
  const money = (value: number) => formatCurrencyCompact(value, currency);
  const unverified =
    taxStatus.hasUnverifiedFigures || (tax?.usesUnverifiedFigures ?? false);
  const figures = result
    ? computeHeadlineFigures(
        plan,
        result.requiredPot,
        balanceAtRetirement,
        basis,
      )
    : null;

  return (
    <details
      ref={detailsRef}
      id="calculation"
      className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      data-testid="calculation-details"
    >
      <summary className="cursor-pointer text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        {strings.layout.calculationTitle}
      </summary>
      <div className="mt-4 flex flex-col gap-5">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {strings.layout.calculationIntro}
        </p>

        {result && figures && (
          <>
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

            {tax && (
              <TaxBreakdown
                strings={strings}
                tax={tax}
                money={money}
                unverified={unverified}
              />
            )}

            {onGbpPerUsdChange && (
              <DualCurrencyHeadline
                strings={strings}
                amount={figures.requiredPot}
                currency={currency}
                gbpPerUsd={plan.assumptions.gbpPerUsd}
                onGbpPerUsdChange={onGbpPerUsdChange}
              />
            )}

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

            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {s.ruleOfThumb}: {s.rule4} {money(result.rule4Percent)} ·{" "}
              {s.rule35} {money(result.rule3_5Percent)}
            </p>
          </>
        )}

        <div
          className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800"
          data-testid="assumptions-disclosure"
        >
          <p className="font-medium text-zinc-900 dark:text-zinc-100">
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
          </p>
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
        </div>
      </div>
    </details>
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
