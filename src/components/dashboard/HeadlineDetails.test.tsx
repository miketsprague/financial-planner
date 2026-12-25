import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HeadlineDetails } from "./HeadlineDetails";
import { useHeadlineSolve } from "@/hooks/useHeadlineSolve";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { expectNoStructuralA11yIssues } from "@/test-a11y";
import type { Plan } from "@/types";

const strings = getLocaleStrings("en-GB");

type Options = {
  plan?: Plan;
  taxAware?: boolean;
  onGbpPerUsdChange?: (rate: number) => void;
};

function Harness({ plan, taxAware = false, onGbpPerUsdChange }: Options) {
  const resolved = plan ?? createExamplePlan();
  const solved = useHeadlineSolve(resolved, taxAware);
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
  it("is collapsed by default and explains the before-tax caveat", () => {
    setup();
    expect(screen.getByTestId("calculation-details")).not.toHaveAttribute(
      "open",
    );
    expect(screen.getByTestId("tax-caveat")).toHaveTextContent(
      strings.headline.taxCaveatTitle,
    );
  });

  it("opens when the in-page link to it is followed", () => {
    setup();
    window.location.hash = "#calculation";
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(screen.getByTestId("calculation-details")).toHaveAttribute("open");
    window.location.hash = "";
  });

  it("shows the target chance and discloses unverified tax figures and years", () => {
    setup();
    expect(screen.getByTestId("target-chance")).toHaveTextContent("90%");
    const d = screen.getByTestId("assumptions-disclosure");
    expect(d).toHaveTextContent(strings.headline.assumptionsUnverifiedBadge);
    expect(d).toHaveTextContent("UK 2026/27 · US 2026");
  });

  it("shows the after-tax breakdown, filing and unverified note when tax-aware", () => {
    setup({ taxAware: true, plan: householdPlan() });
    expect(screen.getByTestId("tax-caveat")).toHaveTextContent(
      strings.headline.taxAware.noteTitle,
    );
    expect(screen.getByTestId("tax-filing")).toHaveTextContent(
      /married filing separately/,
    );
    expect(screen.getByTestId("tax-unverified")).toBeInTheDocument();
    expect(screen.getByTestId("tax-assumptions")).toBeInTheDocument();
  });

  it("shows no US tax note when nobody is a US person", () => {
    const plan = createExamplePlan();
    plan.profile.isUsPerson = false;
    setup({ taxAware: true, plan });
    expect(screen.getByTestId("tax-filing")).toHaveTextContent(
      strings.headline.taxAware.filingNone,
    );
  });

  it("omits the tax breakdown when the tax-aware flag is off", () => {
    setup();
    expect(screen.queryByTestId("tax-breakdown")).not.toBeInTheDocument();
  });

  it("still shows the assumptions when the plan cannot be solved", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = 10;
    setup({ plan });
    expect(screen.getByTestId("assumptions-disclosure")).toBeInTheDocument();
    expect(screen.queryByTestId("tax-caveat")).not.toBeInTheDocument();
  });

  it("hides the dual-currency block unless an FX handler is supplied", () => {
    setup();
    expect(screen.queryByTestId("dual-currency")).not.toBeInTheDocument();
  });

  it("shows the number in both currencies and reports FX edits when enabled", () => {
    const onGbpPerUsdChange = vi.fn();
    setup({ onGbpPerUsdChange });
    expect(screen.getByTestId("dual-currency")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(strings.dualCurrency.rateLabel), {
      target: { value: "0.8" },
    });
    expect(onGbpPerUsdChange).toHaveBeenCalledWith(0.8);
  });

  it("has no structural a11y issues", () => {
    const { container } = setup({ onGbpPerUsdChange: vi.fn() });
    expectNoStructuralA11yIssues(container);
  });
});
