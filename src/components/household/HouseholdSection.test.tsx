import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HouseholdSection } from "./HouseholdSection";
import { HouseholdNotice } from "./HouseholdNotices";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { createDefaultHousehold } from "@/lib/household-edit";
import { expectNoStructuralA11yIssues } from "@/test-a11y";
import type { Plan } from "@/types";

const strings = getLocaleStrings("en-GB");

function setup(plan: Plan) {
  const handlers = {
    onEnable: vi.fn(),
    onDisable: vi.fn(),
    onHouseholdChange: vi.fn(),
    onPartnerChange: vi.fn(),
  };
  const view = render(
    <HouseholdSection strings={strings} plan={plan} {...handlers} />,
  );
  return { ...handlers, ...view };
}

function couplePlan(): Plan {
  const plan = createExamplePlan();
  plan.profile.isUsPerson = false;
  return { ...plan, household: createDefaultHousehold(plan) };
}

describe("HouseholdSection", () => {
  it("offers just-me and me-and-partner, and enables a household", async () => {
    const user = userEvent.setup();
    const { onEnable } = setup(createExamplePlan());
    expect(screen.queryByLabelText("Partner's name")).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText("Plan for"),
      "Me and a partner",
    );
    expect(onEnable).toHaveBeenCalledOnce();
  });

  it("requires confirmation before dropping the partner", async () => {
    const user = userEvent.setup();
    const { onDisable } = setup(couplePlan());
    await user.selectOptions(screen.getByLabelText("Plan for"), "Just me");
    expect(onDisable).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onDisable).toHaveBeenCalledOnce();
  });

  it("edits partner profile, US-person flag and filing election", async () => {
    const user = userEvent.setup();
    const { onPartnerChange, onHouseholdChange } = setup(couplePlan());
    await user.type(screen.getByLabelText("Partner's name"), "X");
    expect(onPartnerChange).toHaveBeenCalledWith({ name: "PartnerX" });
    await user.click(
      screen.getAllByLabelText(/US citizen or US tax resident/)[1],
    );
    expect(onPartnerChange).toHaveBeenCalledWith({ isUsPerson: true });
    await user.click(
      screen.getAllByLabelText(/US citizen or US tax resident/)[0],
    );
    expect(onHouseholdChange).toHaveBeenCalledWith({ primaryIsUsPerson: true });
    await user.selectOptions(
      screen.getByLabelText("US filing election"),
      "Married filing separately",
    );
    expect(onHouseholdChange).toHaveBeenCalledWith({ filingElection: "mfs" });
  });

  it("shows how long until each person retires", () => {
    setup(couplePlan());
    expect(screen.getAllByText(/Retires in \d+ years/).length).toBe(2);
  });

  it("has no structural a11y issues", () => {
    const { container } = setup(couplePlan());
    expectNoStructuralA11yIssues(container);
  });

  it("labels the partner's income currency and lets it be changed", async () => {
    const user = userEvent.setup();
    const { onPartnerChange } = setup(couplePlan());
    const income = screen.getByLabelText(strings.household.partnerIncome);
    expect(income.closest("div")).toHaveTextContent("GBP");
    const partner = screen.getAllByLabelText(strings.cashFlow.currency).at(-1)!;
    await user.selectOptions(partner, "USD");
    expect(onPartnerChange).toHaveBeenCalledWith({
      takeHomeIncome: expect.objectContaining({ currency: "USD" }),
    });
  });
});

describe("HouseholdNotice", () => {
  it("explains a household the editor cannot show", () => {
    render(<HouseholdNotice strings={strings} kind="unsupported" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This plan includes a partner",
    );
  });

  it("explains invalid partner ages", () => {
    render(<HouseholdNotice strings={strings} kind="invalid" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "partner's ages need attention",
    );
  });
});
