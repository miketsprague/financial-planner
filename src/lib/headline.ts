import type { Plan } from "@/types";
import { todaysMoneyInflationRate, todaysMoneyValue } from "@/lib/calculations";
import { householdRetirementAge } from "@/lib/household";
import {
  UK_AUTO_ENROLMENT_2026_27,
  UK_STATE_PENSION_2026_27,
  UK_TAX_2026_27,
  US_401K_2026,
  US_TAX_2026,
  type TaxTable,
  type VerifiedStatus,
} from "@/lib/tax-config";

export type HeadlineBasis = "todays" | "nominal";

export type HeadlineFigures = {
  /** Pot needed at retirement on the chosen basis. */
  requiredPot: number;
  /** Projected balance at retirement on the chosen basis, or null if unavailable. */
  projected: number | null;
  /** projected - requiredPot; negative is a shortfall. */
  difference: number | null;
};

/**
 * Expresses the headline figures on one consistent basis.
 * `requiredPot` is solved in today's money; `balanceAtRetirement` is nominal.
 * Today's money uses the reporting currency's CPI (not the raw `inflationRate`).
 */
export function computeHeadlineFigures(
  plan: Plan,
  requiredPotTodays: number,
  balanceAtRetirementNominal: number | null,
  basis: HeadlineBasis,
): HeadlineFigures {
  const years = Math.max(
    0,
    householdRetirementAge(plan) - plan.profile.currentAge,
  );
  const rate = todaysMoneyInflationRate(
    plan.assumptions,
    plan.profile.reportingCurrency,
  );
  const todaysToNominal = (value: number) =>
    years === 0 ? value : value * (1 + rate) ** years;

  const requiredPot =
    basis === "todays" ? requiredPotTodays : todaysToNominal(requiredPotTodays);
  const projected =
    balanceAtRetirementNominal === null
      ? null
      : basis === "todays"
        ? todaysMoneyValue(balanceAtRetirementNominal, rate, years)
        : balanceAtRetirementNominal;
  return {
    requiredPot,
    projected,
    difference: projected === null ? null : projected - requiredPot,
  };
}

export type TaxAssumptionStatus = {
  /** e.g. "UK 2026/27 · US 2026". */
  taxYearLabel: string;
  /** Weakest verification status across every encoded tax table. */
  weakestStatus: VerifiedStatus;
  hasUnverifiedFigures: boolean;
};

const STATUS_RANK: Record<VerifiedStatus, number> = {
  verified: 0,
  secondary: 1,
  unverified: 2,
};

function allTables(): readonly TaxTable<unknown>[] {
  return [
    ...Object.values(UK_TAX_2026_27),
    ...Object.values(UK_STATE_PENSION_2026_27),
    ...Object.values(US_TAX_2026),
    UK_AUTO_ENROLMENT_2026_27,
    US_401K_2026,
  ];
}

/** Summarises the verification status of the tax tables the app encodes. */
export function getTaxAssumptionStatus(): TaxAssumptionStatus {
  const tables = allTables();
  const weakestStatus = tables.reduce<VerifiedStatus>(
    (worst, t) =>
      STATUS_RANK[t.verifiedStatus] > STATUS_RANK[worst]
        ? t.verifiedStatus
        : worst,
    "verified",
  );
  const label = (jurisdiction: "UK" | "US") =>
    [
      ...new Set(
        tables
          .filter((t) => t.jurisdiction === jurisdiction)
          .map((t) => t.taxYear),
      ),
    ].join(", ");
  return {
    taxYearLabel: `UK ${label("UK")} · US ${label("US")}`,
    weakestStatus,
    hasUnverifiedFigures: weakestStatus !== "verified",
  };
}
