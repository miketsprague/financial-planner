import {
  createRng,
  nextGaussian,
  normalizeSimulationRuns,
} from "./monte-carlo";

/**
 * Correlated Monte Carlo engine (issue #87). Pure and seeded. All defaults are
 * ILLUSTRATIVE planning assumptions, not verified market, FX or mortality
 * data (see specs/correlated-monte-carlo.spec.md). Money is GBP; FX is USD per GBP.
 */

/** Order of the correlated normal shocks drawn each year. */
export const SHOCK_ORDER = ["equity", "bonds", "ukCpi", "usCpi", "fx"] as const;

export type CorrelatedShock = (typeof SHOCK_ORDER)[number];

/** Symmetric 5x5 correlation matrix in SHOCK_ORDER. */
export type CorrelationMatrix = readonly (readonly number[])[];

/** Illustrative correlations (UNVERIFIED): not sourced from a dataset. */
export const DEFAULT_CORRELATIONS: CorrelationMatrix = [
  [1, 0.2, -0.1, -0.1, 0.1],
  [0.2, 1, -0.3, -0.3, 0],
  [-0.1, -0.3, 1, 0.6, -0.1],
  [-0.1, -0.3, 0.6, 1, 0.1],
  [0.1, 0, -0.1, 0.1, 1],
];

/** Gompertz mortality: hazard h(x) = exp((x - mode) / dispersion) / dispersion. */
export type MortalityModel = {
  mode: number;
  dispersion: number;
};

/** Illustrative only (UNVERIFIED): not an ONS/SSA life table. */
export const DEFAULT_MORTALITY: MortalityModel = { mode: 88, dispersion: 9 };

export type CorrelatedMonteCarloInput = {
  /** Starting portfolio in GBP. */
  initialBalance: number;
  /** Annual spending in today's GBP while both people are alive. */
  annualSpending: number;
  /** Share of spending (0–1) incurred in USD, so exposed to FX and US CPI. */
  usdSpendingShare: number;
  /** Spending multiplier (0–1) after the first death. */
  survivorSpendingRatio: number;
  /** Equity share of the portfolio (0–1), rebalanced annually. */
  equityWeight: number;
  /** Starting ages; one entry for a single person, two for a couple. */
  ages: readonly number[];
  /** Last age on the fan chart axis for the first person (default 110). */
  maxAge?: number;
  equity: { mean: number; volatility: number };
  bonds: { mean: number; volatility: number };
  ukCpi: { mean: number; volatility: number };
  usCpi: { mean: number; volatility: number };
  /** Start rate (USD per GBP), annual drift and volatility. */
  fx: { start: number; drift: number; volatility: number };
  /** USD per GBP when the GBP assets were acquired (default `fx.start`). */
  acquisitionFx?: number;
  correlations?: CorrelationMatrix;
  mortality?: MortalityModel;
  runs?: number;
  seed?: number;
};

export type CorrelatedPercentilePoint = {
  age: number;
  /** Real (today's GBP, UK CPI deflated) balances. */
  p10: number;
  p50: number;
  p90: number;
};

export type CorrelatedMonteCarloResult = {
  successProbability: number;
  percentiles: CorrelatedPercentilePoint[];
  /** FX-only USD gain/loss on the GBP portfolio vs its acquisition rate at path end. */
  finalFxGainUsd: { p10: number; p50: number; p90: number };
  /** Median years until the last surviving person dies. */
  medianJointLifeYears: number;
  seed: number;
  runs: number;
};

export const DEFAULT_CORRELATED_SEED = 20260101;
const DEFAULT_MAX_AGE = 110;

/** Cholesky factor of a correlation matrix; null if not positive definite. */
export function choleskyFactor(matrix: CorrelationMatrix): number[][] | null {
  const n = matrix.length;
  const lower: number[][] = Array.from({ length: n }, () =>
    new Array<number>(n).fill(0),
  );
  for (let i = 0; i < n; i++) {
    if (matrix[i].length !== n) return null;
    for (let j = 0; j <= i; j++) {
      let sum = matrix[i][j];
      for (let k = 0; k < j; k++) sum -= lower[i][k] * lower[j][k];
      if (i === j) {
        if (!(sum > 1e-12)) return null;
        lower[i][j] = Math.sqrt(sum);
      } else {
        lower[i][j] = sum / lower[j][j];
      }
    }
  }
  return lower;
}

/** Probability of dying within a year at `age` under a Gompertz model. */
export function annualDeathProbability(
  age: number,
  model: MortalityModel,
): number {
  const dispersion = model.dispersion > 0 ? model.dispersion : 1;
  const hazard = Math.exp((age - model.mode) / dispersion) / dispersion;
  return 1 - Math.exp(-hazard);
}

function nearestRank(sorted: number[], percentile: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil((percentile / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

function finite(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function emptyResult(seed: number): CorrelatedMonteCarloResult {
  return {
    successProbability: 0,
    percentiles: [],
    finalFxGainUsd: { p10: 0, p50: 0, p90: 0 },
    medianJointLifeYears: 0,
    seed,
    runs: 0,
  };
}

/**
 * Run a seeded simulation with correlated equity, bond, UK CPI, US CPI and
 * GBP/USD shocks plus random joint-life longevity. A path succeeds if the
 * portfolio stays above zero until the last person dies. After that the
 * balance is carried forward unchanged so the fan chart keeps P10–P90 and
 * `p10 <= p50 <= p90` at every age. Invalid input returns an empty result.
 */
export function runCorrelatedMonteCarlo(
  input: CorrelatedMonteCarloInput,
): CorrelatedMonteCarloResult {
  const seed = input.seed ?? DEFAULT_CORRELATED_SEED;
  const people = input.ages.filter((age) => Number.isFinite(age) && age >= 0);
  if (
    people.length === 0 ||
    people.length > 2 ||
    people.length !== input.ages.length ||
    !(input.fx.start > 0) ||
    !Number.isFinite(input.fx.start)
  ) {
    return emptyResult(seed);
  }
  const factor = choleskyFactor(input.correlations ?? DEFAULT_CORRELATIONS);
  if (!factor || factor.length !== SHOCK_ORDER.length) return emptyResult(seed);

  const runs = normalizeSimulationRuns(input.runs ?? 1000);
  const mortality = input.mortality ?? DEFAULT_MORTALITY;
  const maxAge = Math.max(
    people[0] + 1,
    Math.floor(finite(input.maxAge ?? DEFAULT_MAX_AGE, DEFAULT_MAX_AGE)),
  );
  const years = maxAge - people[0];
  const startBalance = Math.max(0, finite(input.initialBalance));
  const spending = Math.max(0, finite(input.annualSpending));
  const usdShare = clamp(finite(input.usdSpendingShare), 0, 1);
  const survivorRatio = clamp(finite(input.survivorSpendingRatio, 1), 0, 1);
  const equityWeight = clamp(finite(input.equityWeight), 0, 1);
  const acquisitionFx =
    input.acquisitionFx !== undefined && input.acquisitionFx > 0
      ? input.acquisitionFx
      : input.fx.start;
  const mu = {
    equity: finite(input.equity.mean),
    bonds: finite(input.bonds.mean),
    ukCpi: finite(input.ukCpi.mean),
    usCpi: finite(input.usCpi.mean),
  };
  const vol = (v: number): number => Math.max(0, finite(v));

  const rng = createRng(seed);
  const balancesByYear: number[][] = Array.from({ length: years }, () => []);
  const fxGains: number[] = [];
  const lifeYears: number[] = [];
  let successes = 0;

  for (let run = 0; run < runs; run++) {
    let balance = startBalance;
    let ukIndex = 1;
    let usIndex = 1;
    let fx = input.fx.start;
    const alive = people.map(() => true);
    let failed = false;
    let lastDeathYear = years;
    let allDead = false;

    for (let y = 0; y < years; y++) {
      if (!allDead) {
        const z = SHOCK_ORDER.map(() => nextGaussian(rng));
        const s = factor.map((row) =>
          row.reduce((acc, weight, k) => acc + weight * z[k], 0),
        );
        const equityReturn = Math.max(
          -1,
          mu.equity + vol(input.equity.volatility) * s[0],
        );
        const bondReturn = Math.max(
          -1,
          mu.bonds + vol(input.bonds.volatility) * s[1],
        );
        const ukInflation = Math.max(
          -0.5,
          mu.ukCpi + vol(input.ukCpi.volatility) * s[2],
        );
        const usInflation = Math.max(
          -0.5,
          mu.usCpi + vol(input.usCpi.volatility) * s[3],
        );
        const fxReturn = Math.max(
          -0.9,
          finite(input.fx.drift) + vol(input.fx.volatility) * s[4],
        );

        const aliveCount = alive.filter(Boolean).length;
        const need =
          spending * (aliveCount === people.length ? 1 : survivorRatio);
        ukIndex *= 1 + ukInflation;
        usIndex *= 1 + usInflation;
        const fxNext = fx * (1 + fxReturn);
        // USD spending grows with US CPI and is converted at the year's rate.
        const usdCostGbp =
          (need * usdShare * usIndex * input.fx.start) / fxNext;
        const gbpCost = need * (1 - usdShare) * ukIndex;
        fx = fxNext;

        balance -= usdCostGbp + gbpCost;
        if (balance <= 0) {
          balance = 0;
          failed = true;
        } else {
          balance *=
            1 + equityWeight * equityReturn + (1 - equityWeight) * bondReturn;
        }

        people.forEach((startAge, i) => {
          if (
            alive[i] &&
            rng() < annualDeathProbability(startAge + y, mortality)
          ) {
            alive[i] = false;
          }
        });
        if (!alive.some(Boolean)) {
          allDead = true;
          lastDeathYear = y + 1;
        }
      }
      balancesByYear[y].push(balance / ukIndex);
    }

    if (!failed) successes += 1;
    lifeYears.push(lastDeathYear);
    fxGains.push(balance * (fx - acquisitionFx));
  }

  const percentiles = balancesByYear.map((values, y) => {
    const sorted = [...values].sort((a, b) => a - b);
    return {
      age: people[0] + y + 1,
      p10: nearestRank(sorted, 10),
      p50: nearestRank(sorted, 50),
      p90: nearestRank(sorted, 90),
    };
  });
  const sortedGains = [...fxGains].sort((a, b) => a - b);
  const sortedLife = [...lifeYears].sort((a, b) => a - b);

  return {
    successProbability: successes / runs,
    percentiles,
    finalFxGainUsd: {
      p10: nearestRank(sortedGains, 10),
      p50: nearestRank(sortedGains, 50),
      p90: nearestRank(sortedGains, 90),
    },
    medianJointLifeYears: nearestRank(sortedLife, 50),
    seed,
    runs,
  };
}

/**
 * Safe-withdrawal-rate benchmark to show beside simulation results, never as
 * the answer. Morningstar 2025 (secondary source): 3.9% for 30 years, 3.5% for
 * 35 years. US-retiree evidence only; no UK-specific primary study found.
 * See docs/research/us-uk-tax-investing-retirement.md [S30].
 */
export const SWR_BENCHMARK = {
  low: 0.035,
  high: 0.04,
  source: "Morningstar 2025 (secondary; research doc [S30])",
  basis: "US-based",
  verification: "SECONDARY",
} as const;
