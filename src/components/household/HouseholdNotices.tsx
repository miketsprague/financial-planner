import type { LocaleStrings } from "@/locales/en-GB";

type HouseholdNoticeProps = {
  strings: LocaleStrings;
};

/** Non-dismissible notice shown while the partner's ages are out of order. */
export function HouseholdNotice({ strings }: HouseholdNoticeProps) {
  const s = strings.household;
  return (
    <div
      role="alert"
      data-testid="household-notice-invalid"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
    >
      <p className="font-semibold">{s.invalidTitle}</p>
      <p className="mt-1">{s.invalidBody}</p>
    </div>
  );
}
