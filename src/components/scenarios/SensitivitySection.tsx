"use client";

import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useStagedResult } from "@/hooks/useStagedResult";
import type { LocaleStrings } from "@/locales/en-GB";
import type { Plan } from "@/types";
import { formatCurrencyCompact } from "@/lib/formatting";
import {
  stageRetirementAgeTable,
  stageSensitivity,
  type SensitivityRow,
} from "@/lib/retirement-sensitivity";
import { SectionCard } from "@/components/ui/SectionCard";

type SensitivitySectionProps = {
  strings: LocaleStrings;
  plan: Plan;
};

const SENSITIVITY_DEBOUNCE_MS = 700;

const percent = (value: number) => `${Math.round(value * 100)}%`;

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}

function signed(value: number, digits: number, suffix: string): string {
  const text = (Math.abs(value) * 100).toFixed(digits);
  return `${value < 0 ? "−" : "+"}${text}${suffix}`;
}

function deltaLabel(row: SensitivityRow): string {
  // Spending and FX are relative changes; returns are percentage-point changes.
  return row.kind === "return"
    ? signed(row.delta, 0, " percentage point")
    : signed(row.delta, 0, "%");
}

export function SensitivitySection({ strings, plan }: SensitivitySectionProps) {
  const s = strings.sensitivity;
  const currency = plan.profile.reportingCurrency;
  const money = (value: number) => formatCurrencyCompact(value, currency);
  // The sensitivity grid runs dozens of simulations in one blocking call, so
  // wait for typing to pause rather than recomputing on every keystroke.
  const deferredPlan = useDebouncedValue(plan, SENSITIVITY_DEBOUNCE_MS);
  const tableRun = useStagedResult(deferredPlan, stageRetirementAgeTable);
  const sensitivityRun = useStagedResult(deferredPlan, stageSensitivity);
  const table = tableRun.result;
  const sensitivity = sensitivityRun.result;
  const stale =
    tableRun.inputOfResult !== plan || sensitivityRun.inputOfResult !== plan;

  if (!tableRun.ready || !sensitivityRun.ready) {
    return (
      <SectionCard id="sensitivity" title={s.title}>
        <p className="text-sm text-zinc-600 dark:text-zinc-400" role="status">
          {s.computing}
        </p>
      </SectionCard>
    );
  }

  if (!table || !sensitivity) {
    return (
      <SectionCard id="sensitivity" title={s.title}>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {s.unavailable}
        </p>
      </SectionCard>
    );
  }

  const target = percent(table.threshold);
  const cell = "py-2 pr-3";
  const head = "pb-2 pr-3";

  return (
    <SectionCard id="sensitivity" title={s.title}>
      <div
        className="flex flex-col gap-6"
        aria-busy={stale}
        data-testid="sensitivity-body"
      >
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{s.intro}</p>

        <div>
          <h3 className="mb-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {s.ageHeading}
          </h3>
          <p
            className="mb-2 text-sm text-zinc-800 dark:text-zinc-200"
            data-testid="earliest-age"
          >
            {table.earliestAge === null
              ? fill(s.earliestNone, { target })
              : fill(s.earliest, { target, age: String(table.earliestAge) })}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-sm text-zinc-900 dark:text-zinc-100">
              <caption className="sr-only">{s.ageCaption}</caption>
              <thead className="text-xs uppercase text-zinc-600 dark:text-zinc-400">
                <tr>
                  <th scope="col" className={head}>
                    {s.columns.age}
                  </th>
                  <th scope="col" className={head}>
                    {s.columns.successChance}
                  </th>
                  <th scope="col" className={head}>
                    {s.columns.requiredPot}
                  </th>
                  <th scope="col" className={head}>
                    {s.columns.meets}
                  </th>
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row) => (
                  <tr
                    key={row.age}
                    data-testid="age-row"
                    className={`border-t border-zinc-200 dark:border-zinc-800 ${row.isPlanned ? "bg-blue-50 font-semibold dark:bg-blue-950/30" : ""}`}
                  >
                    <th scope="row" className={`${cell} text-left`}>
                      {row.age}
                      {row.isPlanned && (
                        <span className="ml-2 text-xs font-normal text-blue-900 dark:text-blue-200">
                          ({s.planned})
                        </span>
                      )}
                    </th>
                    <td className={cell}>{percent(row.successProbability)}</td>
                    <td className={cell}>
                      {row.requiredPot === null ? "—" : money(row.requiredPot)}
                    </td>
                    <td className={cell}>
                      {row.meetsThreshold ? s.yes : s.no}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {s.stressHeading}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-sm text-zinc-900 dark:text-zinc-100">
              <caption className="sr-only">{s.stressCaption}</caption>
              <thead className="text-xs uppercase text-zinc-600 dark:text-zinc-400">
                <tr>
                  <th scope="col" className={head}>
                    {s.stressColumns.change}
                  </th>
                  <th scope="col" className={head}>
                    {s.stressColumns.requiredPot}
                  </th>
                  <th scope="col" className={head}>
                    {s.stressColumns.potChange}
                  </th>
                  <th scope="col" className={head}>
                    {s.stressColumns.successChance}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sensitivity.rows.map((row) => (
                  <tr
                    key={`${row.kind}-${row.delta}`}
                    data-testid="stress-row"
                    className="border-t border-zinc-200 dark:border-zinc-800"
                  >
                    <th scope="row" className={`${cell} text-left font-normal`}>
                      {fill(s.kinds[row.kind], { delta: deltaLabel(row) })}
                    </th>
                    <td className={cell}>
                      {row.requiredPot === null ? "—" : money(row.requiredPot)}
                    </td>
                    <td className={cell}>
                      {row.potChange === null
                        ? "—"
                        : `${row.potChange < 0 ? "−" : "+"}${money(Math.abs(row.potChange))}`}
                    </td>
                    <td className={cell}>{percent(row.successProbability)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
