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
  it("leads with the number and a before-tax badge, and keeps workings out of the answer block", () => {
    setup();
    expect(screen.getByTestId("required-pot")).toBeInTheDocument();
    expect(
      screen.getByText(strings.headline.beforeTaxBadge),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("tax-caveat")).not.toBeInTheDocument();
    expect(screen.queryByTestId("dual-currency")).not.toBeInTheDocument();
    expect(screen.queryByTestId("target-chance")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: strings.headline.seeCalculation }),
    ).toHaveAttribute("href", "#calculation");
  });

  it("explains plan success against the target in plain words", () => {
    setup();
    expect(screen.getByTestId("plan-chance")).toHaveTextContent("32%");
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

  it("labels the number after tax when the tax-aware solver is on", () => {
    setup({ taxAware: true });
    expect(
      screen.getByText(strings.headline.taxAware.afterTaxBadge),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(strings.headline.beforeTaxBadge),
    ).not.toBeInTheDocument();
  });

  it("shows the unavailable message when the tax-aware plan cannot be solved", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = 10;
    setup({ taxAware: true, plan });
    expect(screen.getByText(strings.headline.unavailable)).toBeInTheDocument();
  });
});
