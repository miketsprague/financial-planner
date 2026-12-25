import { describe, it, expect } from "vitest";
import { createExamplePlan } from "./example-plan";
import {
  MAX_SCENARIOS,
  applyPreset,
  cloneScenario,
  compareScenarios,
  createPresetScenario,
  parseScenarios,
  presetLabel,
  removeScenario,
  renameScenario,
  serializeScenarios,
  updateScenarioPlan,
  type Scenario,
} from "./scenarios";

const base = () => createExamplePlan();
const withSS = base;
const noSS = () => {
  const plan = base();
  plan.benefits = plan.benefits.filter((b) => b.kind !== "us-social-security");
  return plan;
};

describe("applyPreset", () => {
  it("retires earlier and later without mutating the base plan", () => {
    const plan = base();
    expect(
      applyPreset(plan, { kind: "retire-earlier" })?.profile.retirementAge,
    ).toBe(48);
    expect(
      applyPreset(plan, { kind: "retire-later", years: 5 })?.profile
        .retirementAge,
    ).toBe(55);
    expect(plan.profile.retirementAge).toBe(50);
  });
  it("rejects shifts that make the profile invalid or the years invalid", () => {
    expect(
      applyPreset(base(), { kind: "retire-earlier", years: 40 }),
    ).toBeNull();
    expect(applyPreset(base(), { kind: "retire-later", years: 50 })).toBeNull();
    expect(applyPreset(base(), { kind: "retire-later", years: 0 })).toBeNull();
  });
  it("weakens GBP by 15% (more GBP per USD ... value of USD up)", () => {
    const plan = base();
    const next = applyPreset(plan, { kind: "gbp-weakens" });
    expect(next?.assumptions.gbpPerUsd).toBeCloseTo(
      plan.assumptions.gbpPerUsd / 0.85,
    );
  });
  it("moves reporting to USD", () => {
    expect(
      applyPreset(base(), { kind: "move-to-us" })?.profile.reportingCurrency,
    ).toBe("USD");
  });
  it("sets Social Security claim age and amount from the user's monthly benefit", () => {
    const next = applyPreset(withSS(), {
      kind: "ss-claim-age",
      claimAge: 70,
      monthlyBenefit: 3000,
    });
    const ss = next?.benefits.find((b) => b.kind === "us-social-security");
    expect(ss?.startAge).toBe(70);
    expect(ss?.annualAmount).toBe(36000);
  });
  it("returns null for SS presets with no SS benefit or an invalid claim age", () => {
    expect(
      applyPreset(noSS(), {
        kind: "ss-claim-age",
        claimAge: 62,
        monthlyBenefit: 1,
      }),
    ).toBeNull();
    expect(
      applyPreset(withSS(), {
        kind: "ss-claim-age",
        claimAge: 55,
        monthlyBenefit: 1,
      }),
    ).toBeNull();
  });
});

describe("stay-put preset", () => {
  const moving = () => ({
    ...base(),
    lifeEvents: [
      {
        id: "sell",
        kind: "sell-home" as const,
        name: "Sell",
        age: 40,
        sellingCostRate: 0.02,
      },
    ],
  });

  it("drops the home events from a copy and leaves the base plan alone", () => {
    const plan = moving();
    expect(applyPreset(plan, { kind: "stay-put" })?.lifeEvents).toEqual([]);
    expect(plan.lifeEvents).toHaveLength(1);
  });

  it("does not apply to a plan with no home events", () => {
    expect(applyPreset(base(), { kind: "stay-put" })).toBeNull();
  });

  it("round-trips a scenario that includes home events through export and import", () => {
    const scenarios: Scenario[] = [{ id: "a", name: "Move", plan: moving() }];
    const parsed = parseScenarios(serializeScenarios(scenarios));
    expect(parsed.ok && parsed.scenarios[0].plan.lifeEvents).toHaveLength(1);
  });
});

describe("scenario list operations", () => {
  const s = (id: string): Scenario => ({ id, name: id, plan: base() });
  it("creates labelled preset scenarios", () => {
    expect(
      createPresetScenario("a", base(), { kind: "retire-later" })?.name,
    ).toBe("Retire 2 years later");
    expect(
      createPresetScenario("a", noSS(), {
        kind: "ss-claim-age",
        claimAge: 62,
        monthlyBenefit: 1,
      }),
    ).toBeNull();
    expect(presetLabel({ kind: "gbp-weakens" })).toBe("GBP −15% vs USD");
    expect(presetLabel({ kind: "move-to-us" })).toBe("Move to the US");
    expect(presetLabel({ kind: "retire-earlier", years: 3 })).toBe(
      "Retire 3 years earlier",
    );
    expect(
      presetLabel({ kind: "ss-claim-age", claimAge: 62, monthlyBenefit: 1 }),
    ).toBe("Claim Social Security at 62");
  });
  it("clones deeply, respecting the cap and unknown ids", () => {
    const list = cloneScenario([s("a")], "a", "b");
    expect(list.map((x) => x.name)).toEqual(["a", "a (copy)"]);
    expect(list[1].plan).not.toBe(list[0].plan);
    expect(cloneScenario(list, "zzz", "c")).toBe(list);
    const full = Array.from({ length: MAX_SCENARIOS }, (_, i) => s(`s${i}`));
    expect(cloneScenario(full, "s0", "x")).toBe(full);
  });
  it("renames, updates and removes", () => {
    const list = [s("a"), s("b")];
    expect(renameScenario(list, "a", "  New ")[0].name).toBe("New");
    expect(renameScenario(list, "a", "  ")).toBe(list);
    const plan = base();
    plan.profile.retirementAge = 60;
    expect(
      updateScenarioPlan(list, "b", plan)[1].plan.profile.retirementAge,
    ).toBe(60);
    expect(removeScenario(list, "a").map((x) => x.id)).toEqual(["b"]);
  });
});

describe("compareScenarios", () => {
  it("reports required pot, success and balance series per scenario", () => {
    const early = createPresetScenario("e", base(), {
      kind: "retire-earlier",
      years: 5,
    })!;
    const [a, b] = compareScenarios([
      { id: "base", name: "Base", plan: base() },
      early,
    ]);
    expect(a.balanceByAge.length).toBeGreaterThan(0);
    expect(a.successProbability).toBeGreaterThanOrEqual(b.successProbability);
    expect(a.requiredPot).not.toBeNull();
  });
  it("returns null required pot for an invalid plan", () => {
    const plan = base();
    plan.profile.retirementAge = plan.profile.currentAge;
    expect(
      compareScenarios([{ id: "x", name: "x", plan }])[0].requiredPot,
    ).toBeNull();
  });
});

describe("export / import", () => {
  const list: Scenario[] = [{ id: "a", name: "Base", plan: base() }];
  it("round-trips", () => {
    const res = parseScenarios(serializeScenarios(list));
    expect(res).toEqual({ ok: true, scenarios: list });
  });
  it("rejects bad input", () => {
    const bad = (raw: string) => parseScenarios(raw).ok;
    expect(bad("nope")).toBe(false);
    expect(bad("null")).toBe(false);
    expect(bad(JSON.stringify({ kind: "x", version: 1, scenarios: [] }))).toBe(
      false,
    );
    const wrap = (scenarios: unknown) =>
      JSON.stringify({
        kind: "financial-planner-scenarios",
        version: 1,
        scenarios,
      });
    expect(bad(wrap("x"))).toBe(false);
    expect(bad(wrap(Array(MAX_SCENARIOS + 1).fill(list[0])))).toBe(false);
    expect(bad(wrap([null]))).toBe(false);
    expect(bad(wrap([{ id: "a", name: " ", plan: base() }]))).toBe(false);
    expect(bad(wrap([{ id: "a", name: "a", plan: {} }]))).toBe(false);
    expect(bad(wrap([list[0], list[0]]))).toBe(false);
  });
});
