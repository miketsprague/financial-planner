// Year-keyed tax tables. Figures come from docs/research/us-uk-tax-investing-retirement.md.
// Only VERIFIED figures are encoded in headline tables; SECONDARY figures live in
// tables flagged `verifiedStatus: "secondary"`; UNVERIFIED figures are omitted (see `omitted`).

export type VerifiedStatus = "verified" | "secondary" | "unverified";

export type TaxSource = {
  url: string;
  /** ISO 8601 date the source was read. */
  accessedOn: string;
};

export type TaxTable<T> = {
  /** Human-readable tax year, e.g. "2026/27" (UK) or "2026" (US). */
  taxYear: string;
  jurisdiction: "UK" | "US";
  sources: readonly TaxSource[];
  verifiedStatus: VerifiedStatus;
  values: T;
};

export type UkIncomeTaxValues = {
  personalAllowance: number;
  taperThreshold: number;
  taperEnd: number;
  basicRateBand: number;
  basicRate: number;
  higherRate: number;
  additionalRate: number;
  additionalRateThreshold: number;
};
export type UkCgtValues = {
  annualExemptAmount: number;
  basicRate: number;
  higherRate: number;
};
export type UkDividendValues = {
  allowance: number;
  basicRate: number;
  higherRate: number;
  additionalRate: number;
};
export type UkSavingsValues = {
  startingRateBandMax: number;
  startingRateBandEndsAtIncome: number;
  personalSavingsAllowance: {
    basic: number;
    higher: number;
    additional: number;
  };
};
export type UkNiValues = {
  weeklyPrimaryThreshold: number;
  weeklyUpperEarningsLimit: number;
  mainRate: number;
  upperRate: number;
};
export type UkSdltValues = {
  /** Standard residential rates: each band's rate applies to the price above `from`. */
  bands: readonly { from: number; rate: number }[];
};
export type UkIsaValues = { annualLimit: number };

export type UkPensionValues = {
  /** Share of a UK pension pot that can be taken as a tax-free lump sum. */
  taxFreeLumpSumRate: number;
  /** Lump Sum Allowance (lifetime cap on UK tax-free lump sums). */
  lumpSumAllowance: number;
};
export type UkPensionAccessValues = {
  minimumAccessAge: number;
  /** Age from 6 April 2028; UNVERIFIED. */
  minimumAccessAgeFrom2028: number;
};

export type UsFilingStatus = "single" | "mfj" | "mfs" | "hoh";
export type UsBracket = { rate: number; over: number };
export type UsOrdinaryBracketValues = {
  single: readonly UsBracket[];
  mfj: readonly UsBracket[];
};
export type UsStandardDeductionValues = Record<UsFilingStatus, number>;
export type UsLtcgValues = {
  zeroRateUpTo: { single: number; mfs: number; mfj: number };
  fifteenRateUpTo: { single: number; mfs: number; mfj: number };
  /** Rates applied above each threshold: 0%, 15%, then 20%. */
  rates: readonly [number, number, number];
};
export type UsNiitValues = {
  rate: number;
  magiThreshold: { mfj: number; mfs: number; single: number };
};
export type UsFeieValues = { exclusionLimit: number };
export type UsFtcValues = {
  /** Years a basket's excess foreign tax may be carried back. */
  carrybackYears: number;
  /** Years a basket's excess foreign tax may be carried forward. */
  carryforwardYears: number;
  /** Top ordinary rate used as the denominator of the qualified-income rate differential. */
  topOrdinaryRate: number;
};
export type UsRmdValues = { startAge: number };
export type UsForeignReportingValues = {
  fbarThreshold: number;
  form8938Abroad: {
    single: { yearEnd: number; anyTime: number };
    mfj: { yearEnd: number; anyTime: number };
  };
};

const ACCESSED = "2026-12-24";
const src = (url: string): TaxSource => ({ url, accessedOn: ACCESSED });

const GOV_INCOME_TAX = src("https://www.gov.uk/income-tax-rates");
const IRS_2026 = src(
  "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill",
);

export const UK_TAX_2026_27 = {
  incomeTax: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [GOV_INCOME_TAX],
    verifiedStatus: "verified",
    values: {
      personalAllowance: 12_570,
      taperThreshold: 100_000,
      taperEnd: 125_140,
      basicRateBand: 37_700,
      basicRate: 0.2,
      higherRate: 0.4,
      additionalRate: 0.45,
      additionalRateThreshold: 125_140,
    },
  },
  capitalGainsTax: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [src("https://www.gov.uk/capital-gains-tax/rates")],
    verifiedStatus: "verified",
    values: { annualExemptAmount: 3_000, basicRate: 0.18, higherRate: 0.24 },
  },
  dividends: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [src("https://www.gov.uk/tax-on-dividends")],
    verifiedStatus: "verified",
    values: {
      allowance: 500,
      basicRate: 0.1075,
      higherRate: 0.3575,
      additionalRate: 0.3935,
    },
  },
  savings: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [
      src(
        "https://www.gov.uk/apply-tax-free-interest-on-savings/how-much-is-tax-free",
      ),
    ],
    verifiedStatus: "verified",
    values: {
      startingRateBandMax: 5_000,
      startingRateBandEndsAtIncome: 17_570,
      personalSavingsAllowance: { basic: 1_000, higher: 500, additional: 0 },
    },
  },
  employeeNi: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [src("https://www.gov.uk/national-insurance-rates-letters")],
    verifiedStatus: "verified",
    // Class 1 employee, category A. Applies below State Pension age; post-SPA treatment is not modelled.
    values: {
      weeklyPrimaryThreshold: 242,
      weeklyUpperEarningsLimit: 967,
      mainRate: 0.08,
      upperRate: 0.02,
    },
  },
  isa: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [src("https://www.gov.uk/individual-savings-accounts")],
    verifiedStatus: "verified",
    values: { annualLimit: 20_000 },
  },
  // SECONDARY: figures taken from the issue #82 research (PR #88); the gov.uk pages were not read directly.
  pension: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [
      src("https://www.gov.uk/tax-on-your-private-pension/lump-sum-allowance"),
    ],
    verifiedStatus: "secondary",
    values: { taxFreeLumpSumRate: 0.25, lumpSumAllowance: 268_275 },
  },
  // UNVERIFIED: the 57 from 6 April 2028 rise and the current 55 were not confirmed against a primary source.
  pensionAccess: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [
      src(
        "https://www.gov.uk/personal-pensions-your-rights/when-you-can-take-your-pension",
      ),
    ],
    verifiedStatus: "unverified",
    values: { minimumAccessAge: 55, minimumAccessAgeFrom2028: 57 },
  },
} as const satisfies {
  incomeTax: TaxTable<UkIncomeTaxValues>;
  capitalGainsTax: TaxTable<UkCgtValues>;
  dividends: TaxTable<UkDividendValues>;
  savings: TaxTable<UkSavingsValues>;
  employeeNi: TaxTable<UkNiValues>;
  isa: TaxTable<UkIsaValues>;
  pension: TaxTable<UkPensionValues>;
  pensionAccess: TaxTable<UkPensionAccessValues>;
};

export type UkStatePensionValues = {
  /** Full new State Pension, GBP per week. */
  fullNewWeekly: number;
  qualifyingYearsForFull: number;
  minimumQualifyingYears: number;
  weeksPerYear: number;
};
export type UkClass3Values = { weekly: number; weeksPerYear: number };

/** Triple-lock floor; the other two limbs (CPI, earnings growth) are supplied by the caller. */
export const TRIPLE_LOCK_FLOOR = 0.025;

export const UK_STATE_PENSION_2026_27 = {
  newStatePension: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [src("https://www.gov.uk/new-state-pension/what-youll-get")],
    verifiedStatus: "verified",
    values: {
      fullNewWeekly: 241.3,
      qualifyingYearsForFull: 35,
      minimumQualifyingYears: 10,
      weeksPerYear: 52,
    },
  },
  voluntaryClass3: {
    taxYear: "2026/27",
    jurisdiction: "UK",
    sources: [
      src(
        "https://www.gov.uk/government/publications/rates-and-allowances-pension-schemes",
      ),
    ],
    verifiedStatus: "secondary",
    values: { weekly: 18.4, weeksPerYear: 52 },
  },
} as const satisfies {
  newStatePension: TaxTable<UkStatePensionValues>;
  voluntaryClass3: TaxTable<UkClass3Values>;
};

export const US_TAX_2026 = {
  // MFS brackets were not verified, so they are omitted rather than assumed.
  ordinaryBrackets: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [IRS_2026],
    verifiedStatus: "verified",
    values: {
      single: [
        { rate: 0.1, over: 0 },
        { rate: 0.12, over: 12_400 },
        { rate: 0.22, over: 50_400 },
        { rate: 0.24, over: 105_700 },
        { rate: 0.32, over: 201_775 },
        { rate: 0.35, over: 256_225 },
        { rate: 0.37, over: 640_600 },
      ],
      mfj: [
        { rate: 0.1, over: 0 },
        { rate: 0.12, over: 24_800 },
        { rate: 0.22, over: 100_800 },
        { rate: 0.24, over: 211_400 },
        { rate: 0.32, over: 403_550 },
        { rate: 0.35, over: 512_450 },
        { rate: 0.37, over: 768_700 },
      ],
    },
  },
  // ASSUMPTION (UNVERIFIED): MFS 10-35% thresholds are half the MFJ thresholds and the 37%
  // threshold is half of MFJ's, which matches the statutory structure but was not read from
  // IRS primary sources. Confirm against the IRS 2026 inflation release before relying on it.
  ordinaryBracketsMfsAssumed: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [IRS_2026],
    verifiedStatus: "unverified",
    values: [
      { rate: 0.1, over: 0 },
      { rate: 0.12, over: 12_400 },
      { rate: 0.22, over: 50_400 },
      { rate: 0.24, over: 105_700 },
      { rate: 0.32, over: 201_775 },
      { rate: 0.35, over: 256_225 },
      { rate: 0.37, over: 384_350 },
    ],
  },
  standardDeduction: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [IRS_2026],
    verifiedStatus: "verified",
    values: { single: 16_100, mfs: 16_100, mfj: 32_200, hoh: 24_150 },
  },
  longTermCapitalGains: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [src("https://www.irs.gov/pub/irs-drop/rp-25-32.pdf")],
    verifiedStatus: "verified",
    values: {
      zeroRateUpTo: { single: 49_450, mfs: 49_450, mfj: 98_900 },
      fifteenRateUpTo: { single: 545_500, mfs: 306_850, mfj: 613_700 },
      rates: [0, 0.15, 0.2],
    },
  },
  niit: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [src("https://www.irs.gov/taxtopics/tc559")],
    verifiedStatus: "verified",
    values: {
      rate: 0.038,
      magiThreshold: { mfj: 250_000, mfs: 125_000, single: 200_000 },
    },
  },
  feie: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [IRS_2026],
    verifiedStatus: "verified",
    values: { exclusionLimit: 132_900 },
  },
  // UNVERIFIED: the 1-back / 10-forward carryover (IRC §904(c)) was taken from the issue #80
  // acceptance-criteria comment and not read from a primary source. Confirm before relying on it.
  foreignTaxCredit: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [src("https://www.irs.gov/publications/p514")],
    verifiedStatus: "unverified",
    values: { carrybackYears: 1, carryforwardYears: 10, topOrdinaryRate: 0.37 },
  },
  rmd: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [
      src(
        "https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-required-minimum-distributions-rmds",
      ),
    ],
    verifiedStatus: "verified",
    values: { startAge: 73 },
  },
  // Primary pages were not read directly for these figures.
  foreignReporting: {
    taxYear: "2026",
    jurisdiction: "US",
    sources: [
      src(
        "https://www.irs.gov/businesses/comparison-of-form-8938-and-fbar-requirements",
      ),
      src("https://nottinghamcpa.com/guides/foreign-accounts-fbar-form-8938"),
    ],
    verifiedStatus: "secondary",
    values: {
      fbarThreshold: 10_000,
      form8938Abroad: {
        single: { yearEnd: 200_000, anyTime: 300_000 },
        mfj: { yearEnd: 400_000, anyTime: 600_000 },
      },
    },
  },
} as const satisfies {
  ordinaryBrackets: TaxTable<UsOrdinaryBracketValues>;
  ordinaryBracketsMfsAssumed: TaxTable<readonly UsBracket[]>;
  standardDeduction: TaxTable<UsStandardDeductionValues>;
  longTermCapitalGains: TaxTable<UsLtcgValues>;
  niit: TaxTable<UsNiitValues>;
  feie: TaxTable<UsFeieValues>;
  foreignTaxCredit: TaxTable<UsFtcValues>;
  rmd: TaxTable<UsRmdValues>;
  foreignReporting: TaxTable<UsForeignReportingValues>;
};

export type UkAutoEnrolmentValues = {
  qualifyingEarningsLower: number;
  qualifyingEarningsUpper: number;
  minimumEmployerRate: number;
  minimumTotalRate: number;
};
export type Us401kValues = {
  electiveDeferralLimit: number;
  annualAdditionsLimit: number;
};

// SECONDARY: statutory auto-enrolment minimums and qualifying-earnings band as last known (unchanged
// since 2014/15 rates / 2024/25 band); gov.uk could not be read directly, so confirm before relying on it.
export const UK_AUTO_ENROLMENT_2026_27 = {
  taxYear: "2026/27",
  jurisdiction: "UK",
  sources: [
    src(
      "https://www.gov.uk/workplace-pensions/what-you-your-employer-and-the-government-pay",
    ),
  ],
  verifiedStatus: "secondary",
  values: {
    qualifyingEarningsLower: 6_240,
    qualifyingEarningsUpper: 50_270,
    minimumEmployerRate: 0.03,
    minimumTotalRate: 0.08,
  },
} as const satisfies TaxTable<UkAutoEnrolmentValues>;

// UNVERIFIED: 2026 limits recalled from IRS Notice 2025-67; the IRS page could not be read directly.
export const US_401K_2026 = {
  taxYear: "2026",
  jurisdiction: "US",
  sources: [
    src(
      "https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-401k-and-profit-sharing-plan-contribution-limits",
    ),
  ],
  verifiedStatus: "unverified",
  values: { electiveDeferralLimit: 24_500, annualAdditionsLimit: 72_000 },
} as const satisfies TaxTable<Us401kValues>;

/** Figures deliberately not encoded because the research could not verify them. */
export const UNVERIFIED_OMITTED = [
  "UK employee NI after State Pension age",
  "UK savings interest rates",
  "UK Marriage Allowance amount",
  "US MFS ordinary income brackets (encoded only as ordinaryBracketsMfsAssumed, unverified)",
  "US age-65+ senior deduction amount and phase-out",
  "US RMD age 75 from 2033",
  "US 10% early-distribution penalty before age 59½",
  "US RMD divisor (Uniform Lifetime Table)",
  "Employer match formulas and catch-up contributions (match % and cap are user-supplied; catch-up limits not encoded)",
  "UK auto-enrolment and 401(k) figures are encoded but flagged secondary/unverified pending primary-source confirmation",
  "UK State Pension deferral uplift rate (supplied by the user if modelled)",
  "US Social Security claiming-age adjustment factors, PIA bend points and totalisation (benefit at claim age is user-supplied)",
] as const;

/**
 * England and Northern Ireland SDLT, standard rates for a main residence, effective 1 April 2025
 * (the nil-rate band returned to £125,000). SECONDARY: the gov.uk page was read via a search
 * snippet, not directly. Not modelled: first-time-buyer relief, the additional-dwelling and
 * non-UK-resident surcharges, Scotland (LBTT) and Wales (LTT).
 */
export const UK_SDLT_2026_27 = {
  taxYear: "2026/27",
  jurisdiction: "UK",
  sources: [
    src("https://www.gov.uk/stamp-duty-land-tax/residential-property-rates"),
  ],
  verifiedStatus: "secondary",
  values: {
    bands: [
      { from: 0, rate: 0 },
      { from: 125_000, rate: 0.02 },
      { from: 250_000, rate: 0.05 },
      { from: 925_000, rate: 0.1 },
      { from: 1_500_000, rate: 0.12 },
    ],
  },
} as const satisfies TaxTable<UkSdltValues>;

export type TaxYearKey = "2026/27" | "2026";

export const UK_TAX_TABLES: Readonly<Record<"2026/27", typeof UK_TAX_2026_27>> =
  {
    "2026/27": UK_TAX_2026_27,
  };
export const US_TAX_TABLES: Readonly<Record<"2026", typeof US_TAX_2026>> = {
  "2026": US_TAX_2026,
};

/** Returns UK tables for a tax year (e.g. "2026/27"), or undefined if not configured. */
export function getUkTaxTables(
  taxYear: string,
): typeof UK_TAX_2026_27 | undefined {
  return (UK_TAX_TABLES as Record<string, typeof UK_TAX_2026_27>)[taxYear];
}

/** Returns US tables for a tax year (e.g. "2026"), or undefined if not configured. */
export function getUsTaxTables(
  taxYear: string,
): typeof US_TAX_2026 | undefined {
  return (US_TAX_TABLES as Record<string, typeof US_TAX_2026>)[taxYear];
}
