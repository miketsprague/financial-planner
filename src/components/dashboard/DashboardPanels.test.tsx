import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardMetrics, getBalanceAtRetirement } from "./DashboardMetrics";
import { InsightsPanel } from "./InsightsPanel";
import { getLocaleStrings } from "@/locales";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

const strings = getLocaleStrings("en-GB");

describe("DashboardMetrics", () => {
  const base = {
    strings,
    currency: "GBP" as const,
    netWorth: 250_000,
    annualSavings: 12_000,
    retirementAge: 65,
    successProbability: 0.85,
    balanceAtRetirement: 900_000,
  };

  it("shows each metric with GBP formatting", () => {
    const { container } = render(<DashboardMetrics {...base} />);
    expect(screen.getByText("85%")).toBeInTheDocument();
    expect(screen.getByText("65")).toBeInTheDocument();
    expect(screen.getByText(/£250/)).toBeInTheDocument();
    expectNoStructuralA11yIssues(container);
  });

  it("shows a dash when no balance is available", () => {
    render(
      <DashboardMetrics
        {...base}
        balanceAtRetirement={null}
        annualSavings={-1}
        successProbability={0.5}
      />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("labels the success and balance tiles with their basis in headline V2", () => {
    render(
      <DashboardMetrics
        {...base}
        headlineV2={{ basisSuffix: "(today's money)" }}
      />,
    );
    expect(
      screen.getByText(strings.dashboard.successProbabilityV2),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${strings.dashboard.balanceAtRetirementV2} (today's money)`,
      ),
    ).toBeInTheDocument();
  });
});

describe("getBalanceAtRetirement", () => {
  it("returns the closing balance at the retirement age or null", () => {
    const projection = [
      { age: 64, closingBalance: 1 },
      { age: 65, closingBalance: 2 },
    ] as Parameters<typeof getBalanceAtRetirement>[0];
    expect(getBalanceAtRetirement(projection, 65)).toBe(2);
    expect(getBalanceAtRetirement(projection, 70)).toBeNull();
  });
});

describe("InsightsPanel", () => {
  it("shows the empty state", () => {
    render(<InsightsPanel strings={strings} insights={[]} />);
    expect(screen.getByText(strings.insights.empty)).toBeInTheDocument();
  });

  it("lists insights of both severities", () => {
    const { container } = render(
      <InsightsPanel
        strings={strings}
        insights={[
          { id: "a", severity: "warning", title: "Warn", detail: "Detail A" },
          { id: "b", severity: "info", title: "Note", detail: "Detail B" },
        ]}
      />,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Detail B")).toBeInTheDocument();
    expectNoStructuralA11yIssues(container);
  });
});
