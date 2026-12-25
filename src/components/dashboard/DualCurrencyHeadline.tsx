import type { LocaleStrings } from "@/locales/en-GB";
import type { Currency } from "@/types";
import { toDualCurrency } from "@/lib/dual-currency";
import { formatCurrencyCompact, formatNumber } from "@/lib/formatting";
import { NumberField } from "@/components/ui/NumberField";

type DualCurrencyHeadlineProps = {
  strings: LocaleStrings;
  /** Headline amount in `currency` on whichever basis the hero shows. */
  amount: number;
  currency: Currency;
  gbpPerUsd: number;
  onGbpPerUsdChange: (gbpPerUsd: number) => void;
};

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}

/** The headline number in both GBP and USD, with the FX assumption visible, editable and disclosed. */
export function DualCurrencyHeadline({
  strings,
  amount,
  currency,
  gbpPerUsd,
  onGbpPerUsdChange,
}: DualCurrencyHeadlineProps) {
  const s = strings.dualCurrency;
  const dual = toDualCurrency(amount, currency, gbpPerUsd);
  const other: Currency = currency === "GBP" ? "USD" : "GBP";

  return (
    <div
      className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800"
      data-testid="dual-currency"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          {s.title}
        </p>
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
          {s.unverifiedBadge}
        </span>
      </div>

      {dual ? (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-zinc-700 dark:text-zinc-300">
            <dt>{s.inGbp}</dt>
            <dd className="font-semibold" data-testid="dual-gbp">
              {formatCurrencyCompact(dual.gbp, "GBP")}
            </dd>
            <dt>{s.inUsd}</dt>
            <dd className="font-semibold" data-testid="dual-usd">
              {formatCurrencyCompact(dual.usd, "USD")}
            </dd>
          </dl>
          <p
            className="text-zinc-800 dark:text-zinc-200"
            data-testid="dual-approx"
          >
            {fill(s.approx, {
              amount: formatCurrencyCompact(
                currency === "GBP" ? dual.usd : dual.gbp,
                other,
              ),
              rate: formatNumber(dual.gbpPerUsd, "en-GB", 4),
            })}
          </p>
        </>
      ) : (
        <p role="alert" className="text-amber-900 dark:text-amber-200">
          {s.rateInvalid}
        </p>
      )}

      <div className="max-w-xs">
        <NumberField
          label={s.rateLabel}
          hint={s.rateHint}
          value={gbpPerUsd}
          min={0.01}
          step={0.01}
          onChange={onGbpPerUsdChange}
        />
      </div>

      <details data-testid="dual-disclosure">
        <summary className="cursor-pointer font-medium text-zinc-900 dark:text-zinc-100">
          {s.disclosureSummary}
        </summary>
        <ul className="mt-2 list-disc pl-5 text-zinc-700 dark:text-zinc-300">
          {s.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
