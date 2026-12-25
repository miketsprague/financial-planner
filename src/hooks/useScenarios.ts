"use client";

import { useCallback, useEffect, useState } from "react";
import type { Plan } from "@/types";
import { generateId } from "@/lib/example-plan";
import {
  cloneScenario,
  createPresetScenario,
  MAX_SCENARIOS,
  parseScenarios,
  removeScenario,
  renameScenario,
  serializeScenarios,
  type Scenario,
  type ScenarioPreset,
} from "@/lib/scenarios";
import { SCENARIOS_STORAGE_KEY } from "@/lib/scenario-view";

function load(): Scenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SCENARIOS_STORAGE_KEY);
    const result = raw ? parseScenarios(raw) : null;
    return result?.ok ? result.scenarios : [];
  } catch {
    return [];
  }
}

export type UseScenariosReturn = {
  scenarios: Scenario[];
  canAdd: boolean;
  /** Returns false when the preset does not apply to the plan or the limit is reached. */
  addPreset: (base: Plan, preset: ScenarioPreset) => boolean;
  /** Snapshot the given plan as a new scenario. */
  addSnapshot: (base: Plan, name: string) => boolean;
  clone: (id: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
};

/**
 * Owns the saved what-if scenarios (snapshots of the plan at creation time), persisted to
 * `localStorage` separately from the plan.
 */
export function useScenarios(): UseScenariosReturn {
  const [scenarios, setScenarios] = useState<Scenario[]>(load);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SCENARIOS_STORAGE_KEY,
        serializeScenarios(scenarios),
      );
    } catch {
      // localStorage unavailable; scenarios stay in memory for this session.
    }
  }, [scenarios]);

  const canAdd = scenarios.length < MAX_SCENARIOS;

  const addPreset = useCallback(
    (base: Plan, preset: ScenarioPreset) => {
      if (!canAdd) return false;
      const created = createPresetScenario(
        generateId("scenario"),
        base,
        preset,
      );
      if (!created) return false;
      setScenarios((prev) => [...prev, created]);
      return true;
    },
    [canAdd],
  );

  const addSnapshot = useCallback(
    (base: Plan, name: string) => {
      const trimmed = name.trim();
      if (!canAdd || !trimmed) return false;
      setScenarios((prev) => [
        ...prev,
        {
          id: generateId("scenario"),
          name: trimmed,
          plan: structuredClone(base),
        },
      ]);
      return true;
    },
    [canAdd],
  );

  const clone = useCallback(
    (id: string) =>
      setScenarios((prev) => cloneScenario(prev, id, generateId("scenario"))),
    [],
  );
  const rename = useCallback(
    (id: string, name: string) =>
      setScenarios((prev) => renameScenario(prev, id, name)),
    [],
  );
  const remove = useCallback(
    (id: string) => setScenarios((prev) => removeScenario(prev, id)),
    [],
  );

  return { scenarios, canAdd, addPreset, addSnapshot, clone, rename, remove };
}
