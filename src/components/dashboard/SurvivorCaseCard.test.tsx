import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SurvivorCaseCard } from "./SurvivorCaseCard";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { createDefaultHousehold } from "@/lib/household-edit";
import type { Plan } from "@/types";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

const strings = getLocaleStrings("en-GB");

function householdPlan(): Plan {
  const plan = createExamplePlan();
  const household = createDefaultHousehold(plan);
  household.primaryIsUsPerson = true;
  household.partner.isUsPerson = true;
  household.partner.name = "Sam";
  return {
    ...plan,
    assumptions: { ...plan.assumptions, simulationRuns: 500 },
    household,
  };
}

function setup(plan: Plan, taxAware = false) {
  const onSpendingRatioChange = vi.fn();
  const utils = render(
    <SurvivorCaseCard
      strings={strings}
      plan={plan}
      taxAware={taxAware}
      onSpendingRatioChange={onSpendingRatioChange}
    />,
  );
  return { ...utils, onSpendingRatioChange };
}

describe("SurvivorCaseCard", () => {
  it("asks for a partner when the plan has no household", () => {
    setup(createExamplePlan());
    expect(screen.getByText(strings.survivor.noHousehold)).toBeInTheDocument();
    expect(screen.queryByTestId("survivor-result")).not.toBeInTheDocument();
  });

  it("offers an Add partner button that calls onAddPartner", () => {
    const onAddPartner = vi.fn();
    render(
      <SurvivorCaseCard
        strings={strings}
        plan={createExamplePlan()}
        onSpendingRatioChange={vi.fn()}
        onAddPartner={onAddPartner}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: strings.survivor.addPartner }),
    );
    expect(onAddPartner).toHaveBeenCalledOnce();
  });

  it("hides the case when the household ages are invalid", () => {
    const plan = householdPlan();
    plan.household!.partner.retirementAge = plan.household!.partner.currentAge;
    setup(plan);
    expect(
      screen.getByText(strings.survivor.invalidHousehold),
    ).toBeInTheDocument();
  });

  it("shows the survivor's number, the both-live comparison and a verdict", () => {
    setup(householdPlan());
    expect(screen.getByTestId("survivor-required-pot")).toBeInTheDocument();
    expect(screen.getByTestId("survivor-both-live")).toBeInTheDocument();
    expect(screen.getByTestId("survivor-verdict")).toHaveTextContent(
      /dies at 80/,
    );
    expect(screen.getByText(strings.survivor.beforeTaxBadge)).toBeVisible();
  });

  it("labels the number after tax when tax-aware", () => {
    setup(householdPlan(), true);
    expect(screen.getByText(strings.survivor.afterTaxBadge)).toBeVisible();
  });

  it("taxes the survivor as a single filer and flags unverified figures", () => {
    setup(householdPlan());
    expect(screen.getByTestId("survivor-filing")).toHaveTextContent(/single/);
    expect(screen.getByTestId("survivor-unverified")).toBeInTheDocument();
    expect(screen.getByTestId("survivor-disclosure")).toHaveTextContent(
      strings.survivor.unverifiedBadge,
    );
  });

  it("updates the result when who dies and the age change", () => {
    setup(householdPlan());
    fireEvent.change(screen.getByLabelText(strings.survivor.whoLabel), {
      target: { value: "partner" },
    });
    fireEvent.change(
      screen.getByLabelText(new RegExp(strings.survivor.deathAgeLabel)),
      { target: { value: "75" } },
    );
    expect(screen.getByTestId("survivor-verdict")).toHaveTextContent(
      /Sam dies at 75/,
    );
  });

  it("reports edits to the survivor spending ratio as a fraction", () => {
    const { onSpendingRatioChange } = setup(householdPlan());
    fireEvent.change(
      screen.getByLabelText(new RegExp(strings.survivor.ratioLabel)),
      { target: { value: "60" } },
    );
    expect(onSpendingRatioChange).toHaveBeenCalledWith(0.6);
  });

  it("explains when there are no years left for the survivor", () => {
    const plan = householdPlan();
    const { partner } = plan.household!;
    plan.profile.planningAge =
      partner.planningAge - (partner.currentAge - plan.profile.currentAge);
    setup(plan);
    fireEvent.change(screen.getByLabelText(strings.survivor.whoLabel), {
      target: { value: "partner" },
    });
    fireEvent.change(
      screen.getByLabelText(new RegExp(strings.survivor.deathAgeLabel)),
      { target: { value: "120" } },
    );
    expect(screen.getByText(strings.survivor.noSurvivorYears)).toBeVisible();
  });

  it("has no structural accessibility issues", () => {
    const { container } = setup(householdPlan());
    expectNoStructuralA11yIssues(container);
  });
});
