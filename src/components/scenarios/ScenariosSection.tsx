"use client";

import { useMemo, useState } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type { Plan } from "@/types";
import { formatCurrencyCompact } from "@/lib/formatting";
import {
  deltaVsBaseline,
  summarisePlan,
  type ScenarioRow,
} from "@/lib/scenario-view";
import {
  MAX_SCENARIOS,
  type Scenario,
  type ScenarioPreset,
} from "@/lib/scenarios";
import { SS_MAX_CLAIM_AGE, SS_MIN_CLAIM_AGE } from "@/lib/state-benefits";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { NumberField } from "@/components/ui/NumberField";
import { SectionCard } from "@/components/ui/SectionCard";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";

type ScenariosSectionProps = {
  strings: LocaleStrings;
  plan: Plan;
  /** Solve the number after UK/US tax, matching the headline (NEXT_PUBLIC_FF_TAX_AWARE_SOLVER). */
  taxAware?: boolean;
  scenarios: Scenario[];
  canAdd: boolean;
  onAddPreset: (preset: ScenarioPreset) => boolean;
  onAddSnapshot: (name: string) => boolean;
  onClone: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onRemove: (id: string) => void;
};

const SS_CLAIM_AGES = [62, 67, 70].filter(
  (age) => age >= SS_MIN_CLAIM_AGE && age <= SS_MAX_CLAIM_AGE,
);

const buttonClass =
  "rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800";

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
const money = (row: ScenarioRow, value: number) =>
  formatCurrencyCompact(value, row.currency);

export function ScenariosSection({
  strings,
  plan,
  taxAware = false,
  scenarios,
  canAdd,
  onAddPreset,
  onAddSnapshot,
  onClone,
  onRename,
  onRemove,
}: ScenariosSectionProps) {
  const s = strings.scenarios;
  const [error, setError] = useState<string | null>(null);
  const [snapshotName, setSnapshotName] = useState("");
  const [ssAge, setSsAge] = useState("70");
  const [ssMonthly, setSsMonthly] = useState(0);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);

  const baseline = useMemo(
    () => summarisePlan("baseline", s.baselineName, plan, taxAware),
    [plan, taxAware, s.baselineName],
  );
  const rows = useMemo(
    () =>
      scenarios.map((sc) => summarisePlan(sc.id, sc.name, sc.plan, taxAware)),
    [scenarios, taxAware],
  );

  const add = (preset: ScenarioPreset) => {
    setError(onAddPreset(preset) ? null : s.presetNotApplicable);
  };

  const presets: { label: string; preset: ScenarioPreset }[] = [
    { label: s.presets.retireEarlier, preset: { kind: "retire-earlier" } },
    { label: s.presets.retireLater, preset: { kind: "retire-later" } },
    { label: s.presets.gbpWeakens, preset: { kind: "gbp-weakens" } },
    { label: s.presets.moveToUs, preset: { kind: "move-to-us" } },
  ];

  const removing = scenarios.find((sc) => sc.id === removingId);

  function renderRow(row: ScenarioRow, isBaseline: boolean) {
    const delta = isBaseline ? null : deltaVsBaseline(baseline, row);
    const vsText = (() => {
      if (!delta) return "—";
      if (delta.requiredPot === null)
        return row.requiredPot === null ? s.unavailable : s.differentCurrency;
      if (Math.round(delta.requiredPot) === 0) return s.noChange;
      const amount = money(row, Math.abs(delta.requiredPot));
      return fill(delta.requiredPot > 0 ? s.moreThan : s.lessThan, { amount });
    })();
    const pointsDiff = delta ? Math.round(delta.successProbability * 100) : 0;
    return (
      <tr
        key={row.id}
        data-testid={isBaseline ? "scenario-baseline" : "scenario-row"}
        className="border-t border-zinc-200 align-top dark:border-zinc-800"
      >
        <th scope="row" className="py-3 pr-3 text-left font-medium">
          {renamingId === row.id ? (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                onRename(row.id, renameValue);
                setRenamingId(null);
              }}
            >
              <TextField
                label={fill(s.renameLabel, { name: row.name })}
                value={renameValue}
                onChange={setRenameValue}
              />
              <div className="flex gap-2">
                <button type="submit" className={buttonClass}>
                  {s.save}
                </button>
                <button
                  type="button"
                  className={buttonClass}
                  onClick={() => setRenamingId(null)}
                >
                  {s.cancel}
                </button>
              </div>
            </form>
          ) : (
            <>
              {row.name}
              {isBaseline && (
                <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-900 dark:bg-blue-900/40 dark:text-blue-200">
                  {s.baselineTag}
                </span>
              )}
            </>
          )}
        </th>
        <td className="py-3 pr-3 font-semibold">
          {row.requiredPot === null
            ? s.unavailable
            : money(row, row.requiredPot)}
        </td>
        <td className="py-3 pr-3">{percent(row.successProbability)}</td>
        <td className="py-3 pr-3">
          {row.projected === null ? s.unavailable : money(row, row.projected)}
        </td>
        <td className="py-3 pr-3">
          {row.gap === null
            ? s.unavailable
            : fill(row.gap < 0 ? s.short : s.ahead, {
                amount: money(row, Math.abs(row.gap)),
              })}
        </td>
        <td className="py-3 pr-3">
          {vsText}
          {delta && pointsDiff !== 0 && (
            <span className="block text-xs text-zinc-600 dark:text-zinc-400">
              {fill(pointsDiff > 0 ? s.pointsUp : s.pointsDown, {
                points: String(Math.abs(pointsDiff)),
              })}
            </span>
          )}
        </td>
        <td className="py-3 pr-3">{row.retirementAge}</td>
        <td className="py-3">
          {!isBaseline && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClass}
                aria-label={`${s.rename} ${row.name}`}
                onClick={() => {
                  setRenamingId(row.id);
                  setRenameValue(row.name);
                }}
              >
                {s.rename}
              </button>
              <button
                type="button"
                className={buttonClass}
                aria-label={`${s.clone} ${row.name}`}
                disabled={!canAdd}
                onClick={() => onClone(row.id)}
              >
                {s.clone}
              </button>
              <button
                type="button"
                className={buttonClass}
                aria-label={`${s.remove} ${row.name}`}
                onClick={() => setRemovingId(row.id)}
              >
                {s.remove}
              </button>
            </div>
          )}
        </td>
      </tr>
    );
  }

  return (
    <SectionCard id="scenarios" title={s.title}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{s.intro}</p>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {s.presetsHeading}
          </h3>
          <div className="flex flex-wrap gap-2">
            {presets.map(({ label, preset }) => (
              <button
                key={preset.kind}
                type="button"
                className={buttonClass}
                disabled={!canAdd}
                onClick={() => add(preset)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
            {s.moveToUsNote}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (onAddSnapshot(snapshotName)) {
                setSnapshotName("");
                setError(null);
              }
            }}
          >
            <TextField
              label={s.snapshotLabel}
              value={snapshotName}
              onChange={setSnapshotName}
              placeholder={s.snapshotPlaceholder}
            />
            <div>
              <button
                type="submit"
                className={buttonClass}
                disabled={!canAdd || !snapshotName.trim()}
              >
                {s.snapshotAdd}
              </button>
            </div>
          </form>

          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add({
                kind: "ss-claim-age",
                claimAge: Number(ssAge),
                monthlyBenefit: ssMonthly,
              });
            }}
          >
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {s.ssHeading}
            </h3>
            <SelectField
              label={s.ssClaimAge}
              value={ssAge}
              onChange={setSsAge}
              options={SS_CLAIM_AGES.map((age) => ({
                value: String(age),
                label: String(age),
              }))}
            />
            <NumberField
              label={s.ssMonthly}
              value={ssMonthly}
              onChange={setSsMonthly}
              min={0}
              hint={s.ssHint}
            />
            <div>
              <button
                type="submit"
                className={buttonClass}
                disabled={!canAdd || ssMonthly <= 0}
              >
                {s.ssAdd}
              </button>
            </div>
          </form>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        {!canAdd && (
          <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
            {fill(s.limitReached, { max: String(MAX_SCENARIOS) })}
          </p>
        )}

        {rows.length === 0 && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{s.empty}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-sm text-zinc-900 dark:text-zinc-100">
            <caption className="sr-only">{s.comparisonCaption}</caption>
            <thead className="text-xs uppercase text-zinc-600 dark:text-zinc-400">
              <tr>
                <th scope="col" className="pb-2 pr-3">
                  {s.columns.scenario}
                </th>
                <th scope="col" className="pb-2 pr-3">
                  {s.columns.requiredPot}
                </th>
                <th scope="col" className="pb-2 pr-3">
                  {s.columns.successChance}
                </th>
                <th scope="col" className="pb-2 pr-3">
                  {s.columns.projected}
                </th>
                <th scope="col" className="pb-2 pr-3">
                  {s.columns.gap}
                </th>
                <th scope="col" className="pb-2 pr-3">
                  {s.columns.vsBaseline}
                </th>
                <th scope="col" className="pb-2 pr-3">
                  {s.columns.retirementAge}
                </th>
                <th scope="col" className="pb-2">
                  {s.columns.actions}
                </th>
              </tr>
            </thead>
            <tbody>
              {renderRow(baseline, true)}
              {rows.map((row) => renderRow(row, false))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          {baseline.afterTax ? s.afterTaxNote : s.beforeTaxNote}
        </p>
      </div>

      <ConfirmDialog
        open={removing !== undefined}
        title={s.removeTitle}
        body={s.removeBody}
        confirmLabel={s.removeConfirm}
        cancelLabel={s.cancel}
        onConfirm={() => {
          if (removingId) onRemove(removingId);
          setRemovingId(null);
        }}
        onCancel={() => setRemovingId(null)}
      />
    </SectionCard>
  );
}
