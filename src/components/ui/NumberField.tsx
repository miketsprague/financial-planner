"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import type { Currency } from "@/types";
import { currencySymbol, formatNumber } from "@/lib/formatting";
import { parseNumberDraft, sanitiseNumberDraft } from "@/lib/number-input";

type NumberFieldProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
  error?: string;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  prefix?: string;
  /** Money fields: shows the currency symbol and code inside the field. */
  currency?: Currency;
};

/**
 * A labelled numeric input with an optional hint and error text, visible
 * focus styles and a comfortable touch target. It owns its text locally:
 * typing echoes instantly, the field may be blank (counted as 0), and no
 * leading 0 is forced. Grouping separators appear only while the field is
 * not focused so the caret never jumps; ArrowUp/ArrowDown step the value.
 */
export function NumberField({
  label,
  value,
  onChange,
  hint,
  error,
  min,
  max,
  step = 1,
  suffix,
  prefix: prefixProp,
  currency,
}: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectOnNextDraft = useRef(false);

  // Select after the ungrouped draft renders, or the swap would drop the selection.
  useLayoutEffect(() => {
    if (draft !== null && selectOnNextDraft.current) {
      selectOnNextDraft.current = false;
      inputRef.current?.select();
    }
  }, [draft]);
  const prefix = currency ? currencySymbol(currency) : prefixProp;
  const allowNegative = min === undefined || min < 0;
  const display =
    draft ?? (Number.isFinite(value) ? formatNumber(value, "en-GB", 10) : "");

  const clampStep = (next: number) =>
    Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="text-sm font-medium text-zinc-700 dark:text-zinc-300"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        {prefix && (
          <span
            className="pointer-events-none absolute left-3 text-sm text-zinc-500"
            aria-hidden
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          ref={inputRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={[
            "min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600",
            "dark:bg-zinc-800 dark:text-zinc-100",
            error ? "border-red-500" : "border-zinc-300 dark:border-zinc-700",
            prefix ? "pl-7" : "",
            currency ? "pr-12" : suffix ? "pr-9" : "",
          ].join(" ")}
          value={display}
          aria-describedby={
            [hintId, errorId].filter(Boolean).join(" ") || undefined
          }
          aria-invalid={Boolean(error)}
          onFocus={() => {
            selectOnNextDraft.current = true;
            setDraft(Number.isFinite(value) ? String(value) : "");
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            const delta = event.key === "ArrowUp" ? step : -step;
            const next = Number(
              clampStep(parseNumberDraft(display) + delta).toFixed(10),
            );
            setDraft(String(next));
            onChange(next);
          }}
          onChange={(event) => {
            const next = sanitiseNumberDraft(event.target.value, allowNegative);
            if (next === null) return;
            setDraft(next);
            onChange(parseNumberDraft(next));
          }}
        />
        {currency && (
          <span
            className="pointer-events-none absolute right-3 text-xs font-medium text-zinc-500"
            data-testid="currency-code"
          >
            {currency}
          </span>
        )}
        {suffix && (
          <span
            className="pointer-events-none absolute right-3 text-sm text-zinc-500"
            aria-hidden
          >
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-zinc-500 dark:text-zinc-400">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          className="text-xs font-medium text-red-600 dark:text-red-400"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
