import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PeopleSection } from "./PeopleSection";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { createDefaultHousehold } from "@/lib/household-edit";
import { expectNoStructuralA11yIssues } from "@/test-a11y";
import type { Plan } from "@/types";

const strings = getLocaleStrings("en-GB");

function setup(plan: Plan, allowPartner = true) {
  const handlers = {
    onProfileChange: vi.fn(),
    onEnable: vi.fn(),
    onDisable: vi.fn(),
    onHouseholdChange: vi.fn(),
    onPartnerChange: vi.fn(),
  };
  const view = render(
    <PeopleSection
      strings={strings}
      plan={plan}
      allowPartner={allowPartner}
      {...handlers}
    />,
  );
  return { ...handlers, ...view };
}

function couplePlan(): Plan {
  const plan = createExamplePlan();
  plan.profile.isUsPerson = false;
  return { ...plan, household: createDefaultHousehold(plan) };
}

const labelsIn = (group: HTMLElement) =>
  Array.from(group.querySelectorAll("label")).map((l) => l.textContent);

describe("PeopleSection", () => {
  it("gives You and Partner the same fields in the same order", () => {
    setup(couplePlan());
    const you = screen.getByRole("group", { name: strings.household.you });
    const partner = screen.getByRole("group", {
      name: strings.household.partner,
    });
    expect(labelsIn(you).slice(1)).toEqual(labelsIn(partner).slice(1));
    expect(labelsIn(you)[0]).toMatch(/name/i);
    expect(labelsIn(partner)[0]).toMatch(/name/i);
    expect(labelsIn(you)).toHaveLength(6);
  });

  it("shows only storable fields for a single person, with the plan-wide settings", () => {
    setup(createExamplePlan());
    const you = screen.getByRole("group", { name: strings.household.you });
    expect(within(you).queryByLabelText(strings.household.yourName)).toBeNull();
    expect(
      screen.queryByRole("group", { name: strings.household.partner }),
    ).toBeNull();
    expect(
      screen.getByLabelText(strings.profile.reportingCurrency),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(strings.profile.yearsUKResident),
    ).toBeInTheDocument();
  });

  it("enables a household from the plan-for select", async () => {
    const user = userEvent.setup();
    const { onEnable } = setup(createExamplePlan());
    await user.selectOptions(
      screen.getByLabelText(strings.household.modeLabel),
      strings.household.meAndPartner,
    );
    expect(onEnable).toHaveBeenCalledOnce();
  });

  it("requires confirmation before dropping the partner", async () => {
    const user = userEvent.setup();
    const { onDisable } = setup(couplePlan());
    await user.selectOptions(
      screen.getByLabelText(strings.household.modeLabel),
      strings.household.justMe,
    );
    expect(onDisable).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onDisable).toHaveBeenCalledOnce();
  });

  it("routes each person's edits to the right handler", async () => {
    const user = userEvent.setup();
    const h = setup(couplePlan());
    const you = screen.getByRole("group", { name: strings.household.you });
    const partner = screen.getByRole("group", {
      name: strings.household.partner,
    });
    await user.type(within(partner).getByLabelText(/name/i), "X");
    expect(h.onPartnerChange).toHaveBeenCalledWith({ name: "PartnerX" });
    await user.type(within(you).getByLabelText(/name/i), "Y");
    expect(h.onHouseholdChange).toHaveBeenCalledWith({
      primaryName: expect.stringMatching(/Y$/),
    });
    await user.click(within(partner).getByLabelText(/US citizen/));
    expect(h.onPartnerChange).toHaveBeenCalledWith({ isUsPerson: true });
    await user.click(within(you).getByLabelText(/US citizen/));
    expect(h.onProfileChange).toHaveBeenCalledWith({ isUsPerson: true });
    await user.selectOptions(
      screen.getByLabelText(strings.household.filingElection),
      "Married filing separately",
    );
    expect(h.onHouseholdChange).toHaveBeenCalledWith({ filingElection: "mfs" });
  });

  it("reports age and currency edits to the profile", async () => {
    const user = userEvent.setup();
    const { onProfileChange } = setup(createExamplePlan());
    const age = screen.getByLabelText(strings.household.currentAge);
    await user.clear(age);
    await user.type(age, "4");
    expect(onProfileChange).toHaveBeenCalledWith({ currentAge: 4 });
    await user.selectOptions(
      screen.getByLabelText(strings.profile.reportingCurrency),
      "USD",
    );
    expect(onProfileChange).toHaveBeenCalledWith({ reportingCurrency: "USD" });
  });

  it("shows how long until each person retires", () => {
    setup(couplePlan());
    expect(screen.getAllByText(/Retires in \d+ years/).length).toBe(2);
  });

  it("flags an invalid age order", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = plan.profile.currentAge - 1;
    setup(plan);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("hides the partner and mode select when partners are not allowed", () => {
    setup(couplePlan(), false);
    expect(screen.queryByLabelText(strings.household.modeLabel)).toBeNull();
    expect(
      screen.queryByRole("group", { name: strings.household.partner }),
    ).toBeNull();
  });

  it("has no structural a11y issues", () => {
    const { container } = setup(couplePlan());
    expectNoStructuralA11yIssues(container);
  });
});
