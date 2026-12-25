import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HeadlineCard } from "./HeadlineCard";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

const strings = getLocaleStrings("en-GB");

function setup(overrides: Partial<Parameters<typeof HeadlineCard>[0]> = {}) {
  const onBasisChange = vi.fn();
  const utils = render(
    <HeadlineCard
      strings={strings}
      plan={createExamplePlan()}
      balanceAtRetirement={1_000_000}
      planSuccessProbability={0.32}
      basis="todays"
      onBasisChange={onBasisChange}
      {...overrides}
    />,
  );
  return { ...utils, onBasisChange };
}

describe("HeadlineCard", () => {
  it("leads with the number, a before-tax badge and a prominent caveat", () => {
    setup();
    expect(screen.getByTestId("required-pot")).toBeInTheDocument();
    expect(
      screen.getByText(strings.headline.beforeTaxBadge),
    ).toBeInTheDocument();
    expect(screen.getByTestId("tax-caveat")).toHaveTextContent(
      strings.headline.taxCaveatTitle,
    );
  });

  it("explains plan success against the target in plain words", () => {
    setup();
    expect(screen.getByTestId("plan-chance")).toHaveTextContent("32%");
    expect(screen.getByTestId("target-chance")).toHaveTextContent("90%");
    expect(screen.getByTestId("headline-verdict")).toHaveTextContent(
      /32% chance of not running out of money; a 90% chance needs/,
    );
  });

  it("states a surplus when the balance exceeds the number", () => {
    setup({ balanceAtRetirement: 100_000_000 });
    expect(screen.getByTestId("headline-verdict")).toHaveTextContent(/ahead/);
  });

  it("omits the shortfall sentence when no balance is available", () => {
    setup({ balanceAtRetirement: null });
    expect(screen.getByTestId("headline-verdict")).not.toHaveTextContent(
      /short|ahead/,
    );
    expect(screen.getByTestId("gap-surplus")).toHaveTextContent("—");
  });

  it("reports the basis toggle state and notifies changes", () => {
    const { onBasisChange } = setup();
    expect(
      screen.getByRole("button", { name: strings.headline.basisTodays }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(
      screen.getByRole("button", { name: strings.headline.basisNominal }),
    );
    expect(onBasisChange).toHaveBeenCalledWith("nominal");
  });

  it("shows the nominal note and a larger number on the nominal basis", () => {
    const { unmount } = setup({ basis: "todays" });
    const todays = screen.getByTestId("required-pot").textContent;
    unmount();
    setup({ basis: "nominal" });
    expect(
      screen.getByText(strings.headline.basisNominalNote),
    ).toBeInTheDocument();
    expect(screen.getByTestId("required-pot").textContent).not.toBe(todays);
  });

  it("discloses unverified tax figures and tax years", () => {
    setup();
    const d = screen.getByTestId("assumptions-disclosure");
    expect(d).toHaveTextContent(strings.headline.assumptionsUnverifiedBadge);
    expect(d).toHaveTextContent("UK 2026/27 · US 2026");
  });

  it("shows an unavailable message for an invalid plan", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = 10;
    setup({ plan });
    expect(screen.getByText(strings.headline.unavailable)).toBeInTheDocument();
  });

  it("has no structural a11y issues", () => {
    const { container } = setup();
    expectNoStructuralA11yIssues(container);
  });

  describe("tax-aware solver (flag on)", () => {
    it("labels the number after tax with breakdown and unverified disclosure", () => {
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
      setup({ taxAware: true, plan });
      expect(
        screen.getByText(strings.headline.taxAware.afterTaxBadge),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(strings.headline.beforeTaxBadge),
      ).not.toBeInTheDocument();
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

    it("shows the unavailable message when the plan cannot be solved", () => {
      const plan = createExamplePlan();
      plan.profile.retirementAge = 10;
      setup({ taxAware: true, plan });
      expect(
        screen.getByText(strings.headline.unavailable),
      ).toBeInTheDocument();
    });

    it("leaves the before-tax card unchanged when the flag is off", () => {
      setup();
      expect(screen.queryByTestId("tax-breakdown")).not.toBeInTheDocument();
    });
  });

  it("hides the dual-currency block unless an FX handler is supplied", () => {
    setup();
    expect(screen.queryByTestId("dual-currency")).not.toBeInTheDocument();
  });

  it("shows the headline in both currencies and reports FX edits when enabled", () => {
    const onGbpPerUsdChange = vi.fn();
    setup({ onGbpPerUsdChange });
    expect(screen.getByTestId("dual-currency")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(strings.dualCurrency.rateLabel), {
      target: { value: "0.8" },
    });
    expect(onGbpPerUsdChange).toHaveBeenCalledWith(0.8);
  });
});
