// Pure helpers for showing one amount in both GBP and USD at a user-supplied FX rate.
import type { Currency } from "@/types";

export type DualCurrencyAmounts = {
  gbp: number;
  usd: number;
  /** GBP for one USD, as supplied by the user. */
  gbpPerUsd: number;
  /** USD for one GBP (the inverse). */
  usdPerGbp: number;
};

/** The rate is usable only when it is a finite positive number. */
export function isUsableGbpPerUsd(rate: number): boolean {
  return Number.isFinite(rate) && rate > 0;
}

/**
 * Expresses an amount held in `reportingCurrency` in both currencies at `gbpPerUsd`. Returns null
 * for an unusable rate (rather than silently falling back to 1:1, which would be misleading) or a
 * non-finite amount.
 */
export function toDualCurrency(
  amount: number,
  reportingCurrency: Currency,
  gbpPerUsd: number,
): DualCurrencyAmounts | null {
  if (!Number.isFinite(amount) || !isUsableGbpPerUsd(gbpPerUsd)) return null;
  const usdPerGbp = 1 / gbpPerUsd;
  return reportingCurrency === "GBP"
    ? { gbp: amount, usd: amount * usdPerGbp, gbpPerUsd, usdPerGbp }
    : { gbp: amount * gbpPerUsd, usd: amount, gbpPerUsd, usdPerGbp };
}
