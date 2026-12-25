import type { LocaleStrings } from "@/locales/en-GB";

type HouseholdNoticeProps = {
  strings: LocaleStrings;
  /** "unsupported": household exists but the editor flag is off. "invalid": partner ages are out of order. */
  kind: "unsupported" | "invalid";
};

/** Non-dismissible notice so a household plan is never mistaken for a single-person one. */
export function HouseholdNotice({ strings, kind }: HouseholdNoticeProps) {
  const s = strings.household;
  const invalid = kind === "invalid";
  return (
    <div
      role="alert"
      data-testid={`household-notice-${kind}`}
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
    >
      <p className="font-semibold">
        {invalid ? s.invalidTitle : s.bannerTitle}
      </p>
      <p className="mt-1">{invalid ? s.invalidBody : s.bannerBody}</p>
    </div>
  );
}
