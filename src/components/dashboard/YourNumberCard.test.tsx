import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { YourNumberCard } from "./YourNumberCard";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";

const strings = getLocaleStrings("en-GB");

describe("YourNumberCard", () => {
  it("shows the number, a gap/surplus and the tax notice", () => {
    render(
      <YourNumberCard
        strings={strings}
        plan={createExamplePlan()}
        balanceAtRetirement={5_000_000}
      />,
    );
    expect(screen.getByTestId("required-pot")).toBeInTheDocument();
    expect(screen.getByTestId("gap-surplus")).toBeInTheDocument();
    expect(screen.getByText(/Tax is not yet modelled/)).toBeInTheDocument();
  });

  it("shows an unavailable message for an invalid plan", () => {
    const plan = createExamplePlan();
    plan.profile.retirementAge = 10;
    render(
      <YourNumberCard
        strings={strings}
        plan={plan}
        balanceAtRetirement={null}
      />,
    );
    expect(
      screen.getByText(strings.yourNumber.unavailable),
    ).toBeInTheDocument();
  });
});
