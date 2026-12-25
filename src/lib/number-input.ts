/**
 * Pure helpers for free-form numeric text entry: the user may clear the field,
 * type partial values such as "-" or "12.", and never sees a forced leading 0.
 */

/**
 * Sanitise raw typed text into a draft that is safe to keep in an input.
 * Strips grouping commas and spaces, rejects non-numeric characters (returns
 * `null` so the caller keeps the previous draft), drops leading zeros, and
 * only permits a minus sign when `allowNegative` is set.
 */
export function sanitiseNumberDraft(
  raw: string,
  allowNegative: boolean,
): string | null {
  const stripped = raw.replace(/[,\s]/g, "");
  const pattern = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/;
  if (!pattern.test(stripped)) return null;
  const negative = stripped.startsWith("-");
  const body = (negative ? stripped.slice(1) : stripped).replace(
    /^0+(?=\d)/,
    "",
  );
  return `${negative ? "-" : ""}${body}`;
}

/** Parse a draft; blank or incomplete text ("", "-", ".") counts as 0. */
export function parseNumberDraft(draft: string): number {
  const n = Number(draft);
  return draft.trim() !== "" && Number.isFinite(n) ? n : 0;
}
