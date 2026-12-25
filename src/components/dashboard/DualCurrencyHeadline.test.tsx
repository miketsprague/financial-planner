import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DualCurrencyHeadline } from "./DualCurrencyHeadline";
import { getLocaleStrings } from "@/locales";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

const strings = getLocaleStrings("en-GB");

function setup(
  props: Partial<Parameters<typeof DualCurrencyHeadline>[0]> = {},
) {
  const onGbpPerUsdChange = vi.fn();
  const utils = render(
    <DualCurrencyHeadline
      strings={strings}
      amount={790_000}
      currency="GBP"
      gbpPerUsd={0.79}
      onGbpPerUsdChange={onGbpPerUsdChange}
      {...props}
    />,
  );
  return { ...utils, onGbpPerUsdChange };
}

describe("DualCurrencyHeadline", () => {
  it("shows the number in both currencies with the rate visible", () => {
    setup();
    expect(screen.getByTestId("dual-gbp")).toHaveTextContent("£790k");
    expect(screen.getByTestId("dual-usd")).toHaveTextContent("US$1m");
    expect(screen.getByTestId("dual-approx")).toHaveTextContent(
      "≈ US$1m at 0.79 GBP per USD",
    );
    expect(
      screen.getByLabelText(strings.dualCurrency.rateLabel),
    ).toHaveDisplayValue("0.79");
  });

  it("labels the rate unverified and discloses what the conversion assumes", () => {
    setup();
    expect(
      screen.getByText(strings.dualCurrency.unverifiedBadge),
    ).toBeInTheDocument();
    for (const point of strings.dualCurrency.points) {
      expect(screen.getByText(point)).toBeInTheDocument();
    }
  });

  it("reports edits to the exchange rate", () => {
    const { onGbpPerUsdChange } = setup();
    fireEvent.change(screen.getByLabelText(strings.dualCurrency.rateLabel), {
      target: { value: "0.8" },
    });
    expect(onGbpPerUsdChange).toHaveBeenCalledWith(0.8);
  });

  it("converts a USD amount to GBP", () => {
    setup({ amount: 1_000_000, currency: "USD", gbpPerUsd: 0.8 });
    expect(screen.getByTestId("dual-gbp")).toHaveTextContent("£800k");
    expect(screen.getByTestId("dual-usd")).toHaveTextContent("US$1m");
    expect(screen.getByTestId("dual-approx")).toHaveTextContent("≈ £800k");
  });

  it("warns instead of showing a misleading figure for an unusable rate", () => {
    setup({ gbpPerUsd: 0 });
    expect(screen.getByRole("alert")).toHaveTextContent(
      strings.dualCurrency.rateInvalid,
    );
    expect(screen.queryByTestId("dual-usd")).not.toBeInTheDocument();
  });

  it("has no structural accessibility issues", () => {
    const { container } = setup();
    expectNoStructuralA11yIssues(container);
  });
});
