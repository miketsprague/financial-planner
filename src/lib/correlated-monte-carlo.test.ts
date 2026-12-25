import { describe, expect, it } from "vitest";
import {
  annualDeathProbability,
  choleskyFactor,
  DEFAULT_CORRELATIONS,
  DEFAULT_MORTALITY,
  runCorrelatedMonteCarlo,
  type CorrelatedMonteCarloInput,
} from "./correlated-monte-carlo";

const base: CorrelatedMonteCarloInput = {
  initialBalance: 800_000,
  annualSpending: 30_000,
  usdSpendingShare: 0.25,
  survivorSpendingRatio: 0.7,
  equityWeight: 0.6,
  ages: [65, 63],
  equity: { mean: 0.06, volatility: 0.16 },
  bonds: { mean: 0.03, volatility: 0.06 },
  ukCpi: { mean: 0.025, volatility: 0.01 },
  usCpi: { mean: 0.028, volatility: 0.01 },
  fx: { start: 1.3, drift: 0, volatility: 0.08 },
  runs: 1000,
};

describe("choleskyFactor", () => {
  it("reconstructs the correlation matrix", () => {
    const l = choleskyFactor(DEFAULT_CORRELATIONS)!;
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) {
        const v = l[i].reduce((a, _, k) => a + l[i][k] * l[j][k], 0);
        expect(v).toBeCloseTo(DEFAULT_CORRELATIONS[i][j], 10);
      }
  });
  it("rejects non-positive-definite and ragged matrices", () => {
    expect(
      choleskyFactor([
        [1, 2],
        [2, 1],
      ]),
    ).toBeNull();
    expect(choleskyFactor([[1, 0], [0]])).toBeNull();
  });
});

describe("annualDeathProbability", () => {
  it("rises with age and stays within 0..1", () => {
    const a = annualDeathProbability(65, DEFAULT_MORTALITY);
    const b = annualDeathProbability(95, DEFAULT_MORTALITY);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(b).toBeLessThanOrEqual(1);
    expect(
      annualDeathProbability(65, { mode: 88, dispersion: 0 }),
    ).toBeGreaterThan(0);
  });
});

describe("runCorrelatedMonteCarlo", () => {
  it("is deterministic for a seed and differs across seeds", () => {
    const a = runCorrelatedMonteCarlo({ ...base, seed: 1 });
    expect(runCorrelatedMonteCarlo({ ...base, seed: 1 })).toEqual(a);
    expect(runCorrelatedMonteCarlo({ ...base, seed: 2 })).not.toEqual(a);
  });

  it("keeps ordered P10-P90 bands at every age", () => {
    const r = runCorrelatedMonteCarlo(base);
    expect(r.runs).toBe(1000);
    expect(r.percentiles.length).toBeGreaterThan(0);
    for (const p of r.percentiles) {
      expect(p.p10).toBeLessThanOrEqual(p.p50);
      expect(p.p50).toBeLessThanOrEqual(p.p90);
    }
  });

  it("runs 1000 paths in under 2 seconds", () => {
    const start = performance.now();
    runCorrelatedMonteCarlo(base);
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it("is deterministic when all volatilities are zero", () => {
    const zero = {
      ...base,
      ages: [65],
      mortality: { mode: 200, dispersion: 1 },
      maxAge: 70,
      usdSpendingShare: 0,
      equity: { mean: 0.05, volatility: 0 },
      bonds: { mean: 0.05, volatility: 0 },
      ukCpi: { mean: 0, volatility: 0 },
      usCpi: { mean: 0, volatility: 0 },
      fx: { start: 1.3, drift: 0, volatility: 0 },
    };
    const r = runCorrelatedMonteCarlo(zero);
    const last = r.percentiles[r.percentiles.length - 1];
    expect(last.p10).toBeCloseTo(last.p90, 6);
    expect(r.finalFxGainUsd.p50).toBeCloseTo(0, 6);
    expect(r.successProbability).toBe(1);
  });

  it("fails when spending exceeds the portfolio", () => {
    const r = runCorrelatedMonteCarlo({
      ...base,
      initialBalance: 10_000,
      mortality: { mode: 200, dispersion: 1 },
    });
    expect(r.successProbability).toBe(0);
    expect(r.percentiles[r.percentiles.length - 1].p90).toBe(0);
  });

  it("USD spending and a weakening pound raise ruin risk", () => {
    const stable = runCorrelatedMonteCarlo({
      ...base,
      fx: { start: 1.3, drift: 0, volatility: 0 },
    });
    const weakGbp = runCorrelatedMonteCarlo({
      ...base,
      usdSpendingShare: 1,
      fx: { start: 1.3, drift: -0.03, volatility: 0 },
    });
    expect(weakGbp.successProbability).toBeLessThanOrEqual(
      stable.successProbability,
    );
  });

  it("a couple outlives a single person on average", () => {
    const single = runCorrelatedMonteCarlo({ ...base, ages: [65] });
    const couple = runCorrelatedMonteCarlo(base);
    expect(couple.medianJointLifeYears).toBeGreaterThanOrEqual(
      single.medianJointLifeYears,
    );
  });

  it("reports USD FX gain on GBP assets vs USD basis", () => {
    const r = runCorrelatedMonteCarlo({
      ...base,
      acquisitionFx: 1.2,
      fx: { start: 1.3, drift: 0, volatility: 0.1 },
    });
    expect(r.finalFxGainUsd.p10).toBeLessThanOrEqual(r.finalFxGainUsd.p90);
    const flat = runCorrelatedMonteCarlo({
      ...base,
      fx: { start: 1.3, drift: 0, volatility: 0 },
      acquisitionFx: 0,
    });
    expect(flat.finalFxGainUsd.p50).toBeCloseTo(0, 6);
  });

  it("returns an empty result for invalid input", () => {
    for (const bad of [
      { ages: [] },
      { ages: [60, 60, 60] },
      { ages: [Number.NaN] },
      { fx: { start: 0, drift: 0, volatility: 0 } },
      {
        correlations: [
          [1, 2],
          [2, 1],
        ],
      },
    ]) {
      expect(runCorrelatedMonteCarlo({ ...base, ...bad }).runs).toBe(0);
    }
  });

  it("sanitises non-finite numeric inputs", () => {
    const r = runCorrelatedMonteCarlo({
      ...base,
      initialBalance: Number.NaN,
      annualSpending: Number.NaN,
      usdSpendingShare: Number.NaN,
      equityWeight: 5,
      maxAge: Number.NaN,
      equity: { mean: Number.NaN, volatility: Number.NaN },
    });
    expect(r.runs).toBe(1000);
  });
});
