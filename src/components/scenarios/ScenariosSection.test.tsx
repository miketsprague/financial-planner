import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { applyPreset, type Scenario } from "@/lib/scenarios";
import { expectNoStructuralA11yIssues } from "@/test-a11y";
import { ScenariosSection } from "./ScenariosSection";
import { SensitivitySection } from "./SensitivitySection";

// Each render solves several Monte Carlo problems, which is slow on shared CI runners.
vi.setConfig({ testTimeout: 30_000 });

const strings = getLocaleStrings("en-GB");
const plan = createExamplePlan();
const later: Scenario = {
  id: "s1",
  name: "Retire 2 years later",
  plan: applyPreset(plan, { kind: "retire-later" })!,
};

function setup(scenarios: Scenario[] = [], canAdd = true) {
  const handlers = {
    onAddPreset: vi.fn(() => true),
    onAddSnapshot: vi.fn(() => true),
    onClone: vi.fn(),
    onRename: vi.fn(),
    onRemove: vi.fn(),
  };
  const view = render(
    <ScenariosSection
      strings={strings}
      plan={plan}
      scenarios={scenarios}
      canAdd={canAdd}
      {...handlers}
    />,
  );
  return { ...handlers, ...view };
}

describe("ScenariosSection home move", () => {
  const movingPlan = {
    ...plan,
    lifeEvents: [
      {
        id: "sell",
        kind: "sell-home" as const,
        name: "Sell",
        age: 40,
        sellingCostRate: 0.02,
      },
    ],
  };

  it("offers a stay-put what-if only when the plan has home events", async () => {
    const user = userEvent.setup();
    const onAddPreset = vi.fn(() => true);
    const props = {
      strings,
      scenarios: [],
      canAdd: true,
      onAddPreset,
      onAddSnapshot: vi.fn(() => true),
      onClone: vi.fn(),
      onRename: vi.fn(),
      onRemove: vi.fn(),
    };
    const { unmount } = render(<ScenariosSection {...props} plan={plan} />);
    expect(
      screen.queryByRole("button", { name: strings.scenarios.presets.stayPut }),
    ).not.toBeInTheDocument();
    unmount();
    render(<ScenariosSection {...props} plan={movingPlan} />);
    await user.click(
      screen.getByRole("button", { name: strings.scenarios.presets.stayPut }),
    );
    expect(onAddPreset).toHaveBeenCalledWith({ kind: "stay-put" });
  });
});

describe("ScenariosSection", () => {
  it("shows the baseline and an empty state with no scenarios", () => {
    setup();
    expect(screen.getByTestId("scenario-baseline")).toBeInTheDocument();
    expect(screen.getByText(/No scenarios yet/)).toBeInTheDocument();
  });

  it("adds presets from the chips", async () => {
    const user = userEvent.setup();
    const { onAddPreset } = setup();
    await user.click(
      screen.getByRole("button", { name: "Retire 2 years earlier" }),
    );
    expect(onAddPreset).toHaveBeenCalledWith({ kind: "retire-earlier" });
    expect(
      screen.queryByRole("button", { name: /Move to the US/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Claim age")).not.toBeInTheDocument();
  });

  it("explains when a preset does not apply", async () => {
    const user = userEvent.setup();
    const { onAddPreset } = setup();
    onAddPreset.mockReturnValueOnce(false);
    await user.click(
      screen.getByRole("button", { name: "Retire 2 years later" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/does not apply/);
  });

  it("saves a named snapshot", async () => {
    const user = userEvent.setup();
    const { onAddSnapshot } = setup();
    await user.type(
      screen.getByLabelText("Save the current plan as…"),
      "Plan B",
    );
    await user.click(screen.getByRole("button", { name: "Save snapshot" }));
    expect(onAddSnapshot).toHaveBeenCalledWith("Plan B");
  });

  it("compares each scenario against the baseline", () => {
    setup([later]);
    const row = screen.getByTestId("scenario-row");
    expect(within(row).getByText("Retire 2 years later")).toBeInTheDocument();
    expect(row).toHaveTextContent(/more|less|No change/);
  });

  it("renames, clones and removes (after confirmation)", async () => {
    const user = userEvent.setup();
    const { onRename, onClone, onRemove } = setup([later]);
    await user.click(
      screen.getByRole("button", { name: `Clone ${later.name}` }),
    );
    expect(onClone).toHaveBeenCalledWith("s1");

    await user.click(
      screen.getByRole("button", { name: `Rename ${later.name}` }),
    );
    const input = screen.getByLabelText(`Name for ${later.name}`);
    await user.clear(input);
    await user.type(input, "Plan C");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onRename).toHaveBeenCalledWith("s1", "Plan C");

    await user.click(
      screen.getByRole("button", { name: `Remove ${later.name}` }),
    );
    expect(onRemove).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Remove scenario" }));
    expect(onRemove).toHaveBeenCalledWith("s1");
  });

  it("disables adding at the scenario limit", () => {
    setup([later], false);
    expect(screen.getByRole("status")).toHaveTextContent(/up to 6/);
    expect(
      screen.getByRole("button", { name: "Retire 2 years earlier" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: `Clone ${later.name}` }),
    ).toBeDisabled();
  });

  it("has no structural accessibility issues", () => {
    const { container } = setup([later]);
    expectNoStructuralA11yIssues(container);
  });
});

describe("SensitivitySection", () => {
  it("shows the retirement-age table with the planned age marked and the earliest age", async () => {
    const { container } = render(
      <SensitivitySection strings={strings} plan={plan} />,
    );
    expect(screen.getByText(strings.sensitivity.computing)).toBeInTheDocument();
    expect(
      await screen.findAllByTestId("age-row", {}, { timeout: 15000 }),
    ).toHaveLength(11);
    expect(screen.getByText(/\(your plan\)/)).toBeInTheDocument();
    expect(screen.getByTestId("earliest-age")).toHaveTextContent(/90%/);
    expect(screen.getAllByTestId("stress-row")).toHaveLength(12);
    expectNoStructuralA11yIssues(container);
  }, 20000);

  it("explains when the plan cannot be analysed", async () => {
    const bad = createExamplePlan();
    bad.profile.retirementAge = bad.profile.currentAge - 1;
    render(<SensitivitySection strings={strings} plan={bad} />);
    expect(await screen.findByText(/not available/)).toBeInTheDocument();
  });
});
