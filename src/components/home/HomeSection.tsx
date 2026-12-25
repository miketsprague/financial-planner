"use client";

import { useState } from "react";
import type { LocaleStrings } from "@/locales/en-GB";
import type {
  BuyHomeEvent,
  Currency,
  Home,
  LifeEvent,
  Mortgage,
  Plan,
} from "@/types";
import { CheckboxField } from "@/components/ui/CheckboxField";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { NumberField } from "@/components/ui/NumberField";
import { PercentField } from "@/components/ui/PercentField";
import { SectionCard } from "@/components/ui/SectionCard";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { formatCurrency } from "@/lib/formatting";
import { calculateStampDuty, homeEventWarnings } from "@/lib/home";
import {
  DEFAULT_MORTGAGE,
  createDefaultHome,
  homeEquity,
} from "@/lib/home-edit";

type HomeSectionProps = {
  strings: LocaleStrings;
  plan: Plan;
  onHomeChange: (home: Home | undefined) => void;
  onAddEvent: (kind: LifeEvent["kind"]) => void;
  onUpdateEvent: (id: string, changes: Partial<LifeEvent>) => void;
  onRemoveEvent: (id: string) => void;
};

const CURRENCY_OPTIONS: { value: Currency; label: string }[] = [
  { value: "GBP", label: "GBP (£)" },
  { value: "USD", label: "USD ($)" },
];

const primaryButton =
  "min-h-11 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800";
const secondaryButton =
  "min-h-11 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-zinc-700 dark:text-zinc-200";
const dangerButton =
  "min-h-11 self-start rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-800 dark:text-red-400";
const cardClass =
  "flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800";

type MortgageFieldsProps = {
  strings: LocaleStrings["home"];
  mortgage: Mortgage;
  currency: Currency;
  balanceLabel: string;
  onChange: (mortgage: Mortgage) => void;
};

function MortgageFields({
  strings: s,
  mortgage,
  currency,
  balanceLabel,
  onChange,
}: MortgageFieldsProps) {
  const set = (changes: Partial<Mortgage>) =>
    onChange({ ...mortgage, ...changes });
  return (
    <>
      <NumberField
        label={balanceLabel}
        value={mortgage.balance}
        currency={currency}
        min={0}
        step={1000}
        onChange={(balance) => set({ balance })}
      />
      <PercentField
        label={s.mortgageRate}
        value={mortgage.annualRate}
        min={0}
        max={30}
        onChange={(annualRate) => set({ annualRate })}
      />
      <NumberField
        label={s.mortgageTerm}
        value={mortgage.termYears}
        min={1}
        max={50}
        step={1}
        onChange={(termYears) => set({ termYears })}
      />
      <SelectField
        label={s.mortgageType}
        value={mortgage.repayment}
        options={[
          { value: "repayment", label: s.mortgageTypes.repayment },
          { value: "interest-only", label: s.mortgageTypes["interest-only"] },
        ]}
        onChange={(repayment) => set({ repayment })}
      />
    </>
  );
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);
}

export function HomeSection({
  strings,
  plan,
  onHomeChange,
  onAddEvent,
  onUpdateEvent,
  onRemoveEvent,
}: HomeSectionProps) {
  const s = strings.home;
  const { home } = plan;
  const events = plan.lifeEvents ?? [];
  const warnings = homeEventWarnings(plan);
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);

  const yearsFromNow = (age: number) => {
    const years = age - plan.profile.currentAge;
    return years <= 0
      ? s.yearsFromNow.zero
      : fill(s.yearsFromNow.other, { count: String(years) });
  };

  const renderEvent = (event: LifeEvent) => {
    const eventWarnings = warnings.filter((w) => w.eventId === event.id);
    const update = (changes: Partial<LifeEvent>) =>
      onUpdateEvent(event.id, changes);
    const buy = event.kind === "buy-home" ? (event as BuyHomeEvent) : null;
    return (
      <li key={event.id} className={cardClass}>
        <TextField
          label={s.eventName}
          value={event.name}
          onChange={(name) => update({ name })}
        />
        <NumberField
          label={s.eventAge}
          value={event.age}
          min={plan.profile.currentAge}
          max={120}
          step={1}
          hint={fill(s.eventAgeHint, { years: yearsFromNow(event.age) })}
          onChange={(age) => update({ age })}
        />
        {event.kind === "sell-home" && (
          <PercentField
            label={s.sellingCost}
            value={event.sellingCostRate}
            min={0}
            max={20}
            onChange={(sellingCostRate) => update({ sellingCostRate })}
          />
        )}
        {buy && (
          <>
            <SelectField
              label={s.currency}
              value={buy.currency}
              options={CURRENCY_OPTIONS}
              onChange={(currency) => update({ currency })}
            />
            <NumberField
              label={s.price}
              value={buy.price}
              currency={buy.currency}
              min={0}
              step={10000}
              onChange={(price) => update({ price })}
            />
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {buy.currency === "GBP"
                ? fill(s.stampDuty, {
                    amount: formatCurrency(
                      calculateStampDuty(buy.price),
                      "GBP",
                    ),
                  })
                : s.noStampDuty}
            </p>
            <NumberField
              label={s.purchaseCosts}
              value={buy.purchaseCosts}
              currency={buy.currency}
              min={0}
              step={500}
              onChange={(purchaseCosts) => update({ purchaseCosts })}
            />
            <PercentField
              label={s.growth}
              value={buy.growthRate}
              min={-10}
              max={10}
              onChange={(growthRate) => update({ growthRate })}
            />
            <NumberField
              label={s.runningCost}
              value={buy.annualRunningCostChange}
              currency={buy.currency}
              step={500}
              hint={s.runningCostHint}
              onChange={(annualRunningCostChange) =>
                update({ annualRunningCostChange })
              }
            />
            <CheckboxField
              label={s.newMortgage}
              checked={buy.mortgage !== undefined}
              onChange={(on) =>
                update({
                  mortgage: on
                    ? {
                        ...DEFAULT_MORTGAGE,
                        balance: Math.round(buy.price / 2),
                      }
                    : undefined,
                })
              }
            />
            {buy.mortgage && (
              <MortgageFields
                strings={s}
                mortgage={buy.mortgage}
                currency={buy.currency}
                balanceLabel={s.newMortgageAmount}
                onChange={(mortgage) => update({ mortgage })}
              />
            )}
          </>
        )}
        {eventWarnings.map((w) => (
          <p
            key={w.code}
            role="status"
            className="rounded-md bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
          >
            {s.warnings[w.code]}
          </p>
        ))}
        <button
          type="button"
          className={dangerButton}
          onClick={() => setPendingRemoveId(event.id)}
        >
          {s.removeEvent}
        </button>
      </li>
    );
  };

  return (
    <SectionCard id="home" title={s.title}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{s.intro}</p>

        {home ? (
          <div className={`${cardClass} sm:max-w-md`}>
            <TextField
              label={s.name}
              value={home.name}
              onChange={(name) => onHomeChange({ ...home, name })}
            />
            <SelectField
              label={s.currency}
              value={home.currency}
              options={CURRENCY_OPTIONS}
              onChange={(currency) => onHomeChange({ ...home, currency })}
            />
            <NumberField
              label={s.value}
              value={home.value}
              currency={home.currency}
              min={0}
              step={10000}
              onChange={(value) => onHomeChange({ ...home, value })}
            />
            <PercentField
              label={s.growth}
              value={home.growthRate}
              min={-10}
              max={10}
              hint={s.growthHint}
              onChange={(growthRate) => onHomeChange({ ...home, growthRate })}
            />
            <CheckboxField
              label={s.hasMortgage}
              checked={home.mortgage !== undefined}
              onChange={(on) =>
                onHomeChange({
                  ...home,
                  mortgage: on ? { ...DEFAULT_MORTGAGE } : undefined,
                })
              }
            />
            {home.mortgage && (
              <MortgageFields
                strings={s}
                mortgage={home.mortgage}
                currency={home.currency}
                balanceLabel={s.mortgageBalance}
                onChange={(mortgage) => onHomeChange({ ...home, mortgage })}
              />
            )}
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {fill(s.equity, {
                amount: formatCurrency(homeEquity(home), home.currency),
              })}
            </p>
            <CheckboxField
              label={s.countEquity}
              checked={home.countEquityAtRetirement === true}
              hint={s.countEquityHint}
              onChange={(countEquityAtRetirement) =>
                onHomeChange({ ...home, countEquityAtRetirement })
              }
            />
            <button
              type="button"
              className={dangerButton}
              onClick={() => onHomeChange(undefined)}
            >
              {s.removeHome}
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {s.noHome}
            </p>
            <button
              type="button"
              className={primaryButton}
              onClick={() => onHomeChange(createDefaultHome(plan))}
            >
              {s.addHome}
            </button>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {s.eventsHeading}
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {s.eventsIntro}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={secondaryButton}
              onClick={() => onAddEvent("sell-home")}
            >
              {s.addSell}
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => onAddEvent("buy-home")}
            >
              {s.addBuy}
            </button>
          </div>
          {events.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {s.noEvents}
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {events.map(renderEvent)}
            </ul>
          )}
        </div>

        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          {s.disclosure}
        </p>
      </div>
      <ConfirmDialog
        open={pendingRemoveId !== null}
        title={s.removeEvent}
        body={s.removeConfirm}
        confirmLabel={strings.data.confirm}
        cancelLabel={strings.data.cancel}
        onConfirm={() => {
          if (pendingRemoveId) onRemoveEvent(pendingRemoveId);
          setPendingRemoveId(null);
        }}
        onCancel={() => setPendingRemoveId(null)}
      />
    </SectionCard>
  );
}
