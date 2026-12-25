import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  CURRENT_SCHEMA_VERSION,
  PLAN_STORAGE_KEY,
  clearStoredPlan,
  createPlanEnvelope,
  isValidPlan,
  isValidPlanEnvelope,
  loadStoredPlan,
  parsePlanEnvelope,
  saveStoredPlan,
  serializePlanEnvelope,
} from "./plan-storage";
import { createExamplePlan } from "./example-plan";
import { createSoloHousehold } from "./household";
import type { Plan } from "@/types";

const validPlan: Plan = createExamplePlan();

function makeStore() {
  const store = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      store.delete(key);
    }),
    _store: store,
  };
}

describe("isValidPlan", () => {
  it("accepts a well-formed plan", () => {
    expect(isValidPlan(validPlan)).toBe(true);
  });

  it("rejects a non-object value", () => {
    expect(isValidPlan("not a plan")).toBe(false);
    expect(isValidPlan(null)).toBe(false);
  });

  it("rejects a plan missing the profile", () => {
    const rest: Record<string, unknown> = { ...validPlan };
    delete rest.profile;
    expect(isValidPlan(rest)).toBe(false);
  });

  it("rejects a plan with an invalid account type", () => {
    const invalid = {
      ...validPlan,
      accounts: [{ ...validPlan.accounts[0], type: "bitcoin-wallet" }],
    };
    expect(isValidPlan(invalid)).toBe(false);
  });

  it("rejects a plan with a malformed goal", () => {
    const invalid = { ...validPlan, goals: [{ id: "g1", name: "x" }] };
    expect(isValidPlan(invalid)).toBe(false);
  });

  it("rejects a plan with a malformed benefit", () => {
    const invalid = { ...validPlan, benefits: [{ id: "b1" }] };
    expect(isValidPlan(invalid)).toBe(false);
  });

  it("rejects a plan with malformed assumptions", () => {
    const invalid = { ...validPlan, assumptions: { inflationRate: "high" } };
    expect(isValidPlan(invalid)).toBe(false);
  });

  it("rejects a plan with a non-array accounts field", () => {
    const invalid = { ...validPlan, accounts: "not-an-array" };
    expect(isValidPlan(invalid)).toBe(false);
  });

  it("rejects a plan with an invalid currency", () => {
    const invalid = {
      ...validPlan,
      cashFlow: {
        ...validPlan.cashFlow,
        takeHomeIncome: { amount: 1000, currency: "EUR" },
      },
    };
    expect(isValidPlan(invalid)).toBe(false);
  });
});

describe("isValidPlanEnvelope", () => {
  it("accepts a well-formed envelope", () => {
    expect(isValidPlanEnvelope(createPlanEnvelope(validPlan))).toBe(true);
  });

  it("rejects an unsupported schema version", () => {
    const envelope = { ...createPlanEnvelope(validPlan), schemaVersion: 999 };
    expect(isValidPlanEnvelope(envelope)).toBe(false);
  });

  it("rejects a non-object value", () => {
    expect(isValidPlanEnvelope(42)).toBe(false);
  });

  it("rejects an envelope with an invalid plan", () => {
    const envelope = { ...createPlanEnvelope(validPlan), plan: {} };
    expect(isValidPlanEnvelope(envelope)).toBe(false);
  });
});

describe("createPlanEnvelope / serializePlanEnvelope", () => {
  it("stamps the current schema version and an ISO timestamp", () => {
    const envelope = createPlanEnvelope(validPlan);
    expect(envelope.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(() => new Date(envelope.updatedAt).toISOString()).not.toThrow();
  });

  it("round-trips through JSON", () => {
    const json = serializePlanEnvelope(validPlan);
    const parsed = JSON.parse(json);
    expect(parsed.plan).toEqual(validPlan);
  });
});

describe("parsePlanEnvelope", () => {
  it("parses a valid envelope", () => {
    const json = serializePlanEnvelope(validPlan);
    const result = parsePlanEnvelope(json);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.plan).toEqual(validPlan);
  });

  it("rejects invalid JSON without throwing", () => {
    const result = parsePlanEnvelope("{not json");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/JSON/);
  });

  it("rejects well-formed JSON that is not a valid plan envelope", () => {
    const result = parsePlanEnvelope(JSON.stringify({ hello: "world" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not a supported plan export/);
  });

  it("rejects an envelope with an unsupported schema version", () => {
    const envelope = { ...createPlanEnvelope(validPlan), schemaVersion: 5 };
    const result = parsePlanEnvelope(JSON.stringify(envelope));
    expect(result.ok).toBe(false);
  });
});

describe("localStorage persistence", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", makeStore());
  });

  it("returns null when nothing is stored", () => {
    expect(loadStoredPlan()).toBeNull();
  });

  it("saves and loads a plan round-trip", () => {
    saveStoredPlan(validPlan);
    const loaded = loadStoredPlan();
    expect(loaded).toEqual(validPlan);
  });

  it("stores the plan under the dedicated versioned key", () => {
    saveStoredPlan(validPlan);
    expect(window.localStorage.getItem(PLAN_STORAGE_KEY)).not.toBeNull();
  });

  it("returns null for corrupted stored data instead of throwing", () => {
    window.localStorage.setItem(PLAN_STORAGE_KEY, "not json at all");
    expect(loadStoredPlan()).toBeNull();
  });

  it("clears the stored plan", () => {
    saveStoredPlan(validPlan);
    clearStoredPlan();
    expect(loadStoredPlan()).toBeNull();
  });

  it("does not throw when localStorage.setItem throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => null),
      setItem: vi.fn(() => {
        throw new Error("quota exceeded");
      }),
      removeItem: vi.fn(),
    });
    expect(() => saveStoredPlan(validPlan)).not.toThrow();
  });

  it("does not throw when localStorage.getItem throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => {
        throw new Error("blocked");
      }),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });
    expect(() => loadStoredPlan()).not.toThrow();
    expect(loadStoredPlan()).toBeNull();
  });

  it("does not throw when localStorage.removeItem throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(() => {
        throw new Error("blocked");
      }),
    });
    expect(() => clearStoredPlan()).not.toThrow();
  });
});

describe("schema migration and household", () => {
  const household = {
    primaryEmployment: "employed",
    partner: {
      name: "Partner",
      currentAge: 33,
      retirementAge: 65,
      planningAge: 95,
      employment: "employed",
      takeHomeIncome: { amount: 30000, currency: "GBP" },
      accounts: [],
      benefits: [],
    },
    jointAccounts: [],
    survivorSpendingRatio: 0.7,
  };

  it("stamps schema version 4 on new envelopes", () => {
    expect(createPlanEnvelope(validPlan).schemaVersion).toBe(4);
  });

  it("loads a v3 envelope unchanged, with no home or events added", () => {
    const saved = {
      schemaVersion: 3,
      updatedAt: "2025-01-01T00:00:00.000Z",
      plan: validPlan,
    };
    const result = parsePlanEnvelope(JSON.stringify(saved));
    expect(result.ok && result.plan).toEqual(validPlan);
    if (result.ok) {
      expect(result.plan.home).toBeUndefined();
      expect(result.plan.lifeEvents).toBeUndefined();
    }
  });

  describe("home and events (v4)", () => {
    const mortgage = {
      balance: 400_000,
      annualRate: 0.045,
      termYears: 25,
      repayment: "repayment",
    };
    const home = {
      name: "Flat",
      value: 750_000,
      currency: "GBP",
      growthRate: 0.02,
      mortgage,
    };
    const events = [
      {
        id: "e1",
        kind: "sell-home",
        name: "Sell",
        age: 45,
        sellingCostRate: 0.02,
      },
      {
        id: "e2",
        kind: "buy-home",
        name: "Buy",
        age: 45,
        currency: "GBP",
        price: 1_000_000,
        purchaseCosts: 5_000,
        growthRate: 0.01,
        annualRunningCostChange: 2_000,
        mortgage: { ...mortgage, balance: 500_000 },
      },
    ];

    it("round-trips a home with a mortgage and sell/buy events", () => {
      const plan = { ...validPlan, home, lifeEvents: events } as Plan;
      const result = parsePlanEnvelope(serializePlanEnvelope(plan));
      expect(result.ok && result.plan.home).toEqual(home);
      expect(result.ok && result.plan.lifeEvents).toEqual(events);
    });

    it.each([
      ["a non-numeric home value", { home: { ...home, value: "x" } }],
      [
        "an unknown mortgage repayment type",
        { home: { ...home, mortgage: { ...mortgage, repayment: "balloon" } } },
      ],
      ["events that are not a list", { lifeEvents: "sell" }],
      [
        "an unknown event kind",
        { lifeEvents: [{ ...events[0], kind: "gift" }] },
      ],
      [
        "a buy event missing its price",
        { lifeEvents: [{ ...events[1], price: undefined }] },
      ],
    ])("rejects %s", (_label, extra) => {
      expect(isValidPlan({ ...validPlan, ...extra })).toBe(false);
    });
  });

  it.each([1, 2])(
    "loads a v%i envelope saved without a household as a household of one, other fields unchanged",
    (version) => {
      const { household: _h, ...legacy } = validPlan;
      void _h;
      const saved = {
        schemaVersion: version,
        updatedAt: "2025-01-01T00:00:00.000Z",
        plan: { ...legacy, profile: { ...legacy.profile, isUsPerson: false } },
      };
      const result = parsePlanEnvelope(JSON.stringify(saved));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.plan).toEqual({
          ...saved.plan,
          household: createSoloHousehold({ isUsPerson: false }),
        });
        expect(result.plan.household.partner).toBeUndefined();
        expect(result.plan.household.primaryIsUsPerson).toBe(false);
      }
    },
  );

  it("keeps a saved single US person a US person when upgrading", () => {
    const { household: _h, ...legacy } = validPlan;
    void _h;
    const saved = {
      schemaVersion: 2,
      updatedAt: "2025-01-01T00:00:00.000Z",
      plan: { ...legacy, profile: { ...legacy.profile, isUsPerson: true } },
    };
    const result = parsePlanEnvelope(JSON.stringify(saved));
    expect(result.ok && result.plan.household.primaryIsUsPerson).toBe(true);
  });

  it("accepts a household of one", () => {
    const solo = createSoloHousehold({ isUsPerson: false });
    expect(isValidPlan({ ...validPlan, household: solo })).toBe(true);
  });

  it("round-trips a plan with a household", () => {
    const plan = { ...validPlan, household } as Plan;
    const result = parsePlanEnvelope(serializePlanEnvelope(plan));
    expect(result.ok && result.plan.household).toEqual(household);
  });

  it("loads older plans without a profile US-person flag and rejects a non-boolean one", () => {
    expect(isValidPlan(validPlan)).toBe(true);
    expect(
      isValidPlan({
        ...validPlan,
        profile: { ...validPlan.profile, isUsPerson: true },
      }),
    ).toBe(true);
    expect(
      isValidPlan({
        ...validPlan,
        profile: { ...validPlan.profile, isUsPerson: "yes" },
      }),
    ).toBe(false);
  });

  it("rejects a malformed household", () => {
    expect(isValidPlan({ ...validPlan, household: { partner: 1 } })).toBe(
      false,
    );
  });

  it("rejects a survivor ratio outside 0-1", () => {
    expect(
      isValidPlan({
        ...validPlan,
        household: { ...household, survivorSpendingRatio: 1.5 },
      }),
    ).toBe(false);
  });

  it("rejects an invalid partner employment status", () => {
    const bad = {
      ...household,
      partner: { ...household.partner, employment: "astronaut" },
    };
    expect(isValidPlan({ ...validPlan, household: bad })).toBe(false);
  });
});

describe("household UI fields (optional, backward compatible)", () => {
  const base = {
    primaryEmployment: "employed",
    partner: {
      name: "Sam",
      currentAge: 33,
      retirementAge: 65,
      planningAge: 95,
      employment: "employed",
      takeHomeIncome: { amount: 30000, currency: "GBP" },
      accounts: [],
      benefits: [],
    },
    jointAccounts: [],
    survivorSpendingRatio: 0.7,
  };
  const withHousehold = (household: unknown) =>
    ({ ...validPlan, household }) as unknown;

  it("loads an older household without names, US flags or filing election", () => {
    expect(isValidPlan(withHousehold(base))).toBe(true);
  });

  it("round-trips names, US-person flags and the filing election", () => {
    const household = {
      ...base,
      primaryName: "Mike",
      primaryIsUsPerson: true,
      filingElection: "mfs",
      partner: { ...base.partner, isUsPerson: false },
    };
    const result = parsePlanEnvelope(
      serializePlanEnvelope(withHousehold(household) as Plan),
    );
    expect(result.ok && result.plan.household).toEqual(household);
  });

  it("accepts an empty partner name while it is being edited", () => {
    expect(
      isValidPlan(
        withHousehold({ ...base, partner: { ...base.partner, name: "" } }),
      ),
    ).toBe(true);
  });

  it.each([
    ["an unknown filing election", { ...base, filingElection: "hoh" }],
    ["a non-boolean primary US flag", { ...base, primaryIsUsPerson: "yes" }],
    ["a non-string primary name", { ...base, primaryName: 7 }],
    [
      "a non-boolean partner US flag",
      { ...base, partner: { ...base.partner, isUsPerson: 1 } },
    ],
  ])("rejects %s", (_label, household) => {
    expect(isValidPlan(withHousehold(household))).toBe(false);
  });
});
