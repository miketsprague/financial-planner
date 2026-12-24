/** Dashboard "Your number" card; off unless explicitly enabled. */
export const REQUIRED_PORTFOLIO_FLAG = {
  env: "NEXT_PUBLIC_FF_REQUIRED_PORTFOLIO",
  storageKey: "fp.flags.requiredPortfolio",
} as const;

/** A flag is on only when its env value or localStorage value is exactly "true". */
export function resolveFlag(
  envValue: string | undefined,
  storedValue: string | null,
): boolean {
  return envValue === "true" || storedValue === "true";
}
