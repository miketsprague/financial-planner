import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HeadlineDetails } from "./HeadlineDetails";
import { useHeadlineSolve } from "@/hooks/useHeadlineSolve";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { expectNoStructuralA11yIssues } from "@/test-a11y";
import { setPrimaryUsPerson } from "@/lib/household-edit";
import type { Plan } from "@/types";

const strings = getLocaleStrings("en-GB");

type Options = {
  plan?: Plan;
  onGbpPerUsdChange?: (rate: number) => void;
};

function Harness({ plan, onGbpPerUsdChange = () => {} }: Options) {
  const resolved = plan ?? createExamplePlan();
  const solved = useHeadlineSolve(resolved);
  return (
    <HeadlineDetails
      strings={strings}
      plan={resolved}
      balanceAtRetirement={1_000_000}
      basis="todays"
      solved={solved}
      onGbpPerUsdChange={onGbpPerUsdChange}
    />
  );
}

const setup = (options: Options = {}) => render(<Harness {...options} />);

function householdPlan(): Plan {
  const plan = createExamplePlan();
  plan.household = {
    primaryIsUsPerson: true,
    filingElection: "mfs",
    primaryEmployment: "employed",
    survivorSpendingRatio: 0.7,
    jointAccounts: [],
    partner: {
      name: "Sam",
      currentAge: 35,
      retirementAge: 65,
      planningAge: 95,
      employment: "employed",
      takeHomeIncome: { amount: 20000, currency: "GBP" },
      accounts: [],
      benefits: [],
    },
  };
  return plan;
}

describe("HeadlineDetails", () => {
  it("is collapsed by default and explains that the number is after tax", () => {
    setup();
    expect(screen.getByTestId("calculation-details")).not.toHaveAttribute(
      "open",
    );
    expect(screen.getByTestId("tax-caveat")).toHaveTextContent(
      strings.headline.taxAware.noteTitle,
    );
  });

  it("opens when the in-page link to it is followed", () => {
    setup();
    window.location.hash = "#calculation";
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(screen.getByTestId("calculation-details")).toHaveAttribute("open");
    window.location.hash = "";
  });

  it("shows the target chance and tax years without per-figure unverified badges", () => {
    setup();
    expect(screen.getByTestId("target-chance")).toHaveTextContent("90%");
    const d = screen.getByTestId("assumptions-disclosure");
    expect(d).toHaveTextContent("UK 2026/27 · US 2026");
    expect(d).not.toHaveTextContent(/unverified/i);
    expect(screen.queryByTestId("tax-unverified")).not.toBeInTheDocument();
  });

  it("shows the after-tax breakdown and filing status for a couple", () => {
    setup({ plan: householdPlan() });
    expect(screen.getByTestId("tax-filing")).toHaveTextContent(
      /married filing separately/,
    );
    expect(screen.getByTestId("tax-assumptions")).toBeInTheDocument();
  });

  it("shows no US tax note when nobody is a US person", () => {
    const plan = setPrimaryUsPerson(createExamplePlan(), false);
    setup({ plan });
    expect(screen.getByTestId("tax-filing")).toHaveTextContent(
      strings.headline.taxAware.filingNone,
    );
  });

  it("still shows the assumptions when the plan cannot be solved", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = 10;
    setup({ plan });
    expect(screen.getByTestId("assumptions-disclosure")).toBeInTheDocument();
    expect(screen.queryByTestId("tax-caveat")).not.toBeInTheDocument();
  });

  it("shows the number in both currencies and reports FX edits", () => {
    const onGbpPerUsdChange = vi.fn();
    setup({ onGbpPerUsdChange });
    expect(screen.getByTestId("dual-currency")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(strings.dualCurrency.rateLabel), {
      target: { value: "0.8" },
    });
    expect(onGbpPerUsdChange).toHaveBeenCalledWith(0.8);
  });

  it("has no structural a11y issues", () => {
    const { container } = setup();
    expectNoStructuralA11yIssues(container);
  });
});
