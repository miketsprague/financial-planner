import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AssumptionsSection } from "./AssumptionsSection";
import { CrossBorderGuide } from "../guide/CrossBorderGuide";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

const strings = getLocaleStrings("en-GB");

describe("AssumptionsSection", () => {
  it("reports edits and is accessible", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <AssumptionsSection
        strings={strings}
        assumptions={createExamplePlan().assumptions}
        onChange={onChange}
      />,
    );
    const input = screen.getByLabelText(strings.assumptions.simulationRuns);
    fireEvent.change(input, { target: { value: "2000" } });
    expect(onChange).toHaveBeenCalledWith({ simulationRuns: 2000 });
    expectNoStructuralA11yIssues(container);
  });
});

describe("CrossBorderGuide", () => {
  it("reflects whether the 10-year UK residence milestone is reached", () => {
    const profile = createExamplePlan().profile;
    const { rerender, container } = render(
      <CrossBorderGuide
        strings={strings}
        profile={{ ...profile, yearsUKResident: 3 }}
      />,
    );
    expect(
      screen.getByText(new RegExp(strings.guide.milestoneNotReached)),
    ).toBeInTheDocument();
    rerender(
      <CrossBorderGuide
        strings={strings}
        profile={{ ...profile, yearsUKResident: 12 }}
      />,
    );
    expect(
      screen.getByText(new RegExp(strings.guide.milestoneReached)),
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    expectNoStructuralA11yIssues(container);
  });
});
