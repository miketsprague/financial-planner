import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Plan } from "@/types";
import { HomeSection } from "./HomeSection";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

const strings = getLocaleStrings("en-GB");
const s = strings.home;

const handlers = () => ({
  onHomeChange: vi.fn(),
  onAddEvent: vi.fn(),
  onUpdateEvent: vi.fn(),
  onRemoveEvent: vi.fn(),
});

const mortgage = {
  balance: 400_000,
  annualRate: 0.045,
  termYears: 25,
  repayment: "repayment" as const,
};

function planWithMove(): Plan {
  return {
    ...createExamplePlan(),
    home: {
      name: "London flat",
      value: 750_000,
      currency: "GBP",
      growthRate: 0.02,
      mortgage,
    },
    lifeEvents: [
      {
        id: "sell",
        kind: "sell-home",
        name: "Sell the flat",
        age: 40,
        sellingCostRate: 0.02,
      },
      {
        id: "buy",
        kind: "buy-home",
        name: "Buy in the country",
        age: 40,
        currency: "GBP",
        price: 1_000_000,
        purchaseCosts: 5_000,
        growthRate: 0.01,
        annualRunningCostChange: 0,
        mortgage: { ...mortgage, balance: 500_000 },
      },
    ],
  };
}

describe("HomeSection", () => {
  it("offers to add a home when there is none, and says renters can skip", async () => {
    const user = userEvent.setup();
    const h = handlers();
    render(<HomeSection strings={strings} plan={createExamplePlan()} {...h} />);
    expect(screen.getByText(s.noHome)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: s.addHome }));
    expect(h.onHomeChange).toHaveBeenCalledWith(
      expect.objectContaining({ currency: "GBP", value: 0 }),
    );
  });

  it("shows home equity as value minus mortgage and says it is not in the pot", () => {
    render(
      <HomeSection strings={strings} plan={planWithMove()} {...handlers()} />,
    );
    expect(screen.getByText(/Home equity today: £350,000/)).toBeInTheDocument();
    expect(
      screen.getByText(/Not counted in the pot you need/),
    ).toBeInTheDocument();
  });

  it("shows UK stamp duty for a £1m purchase and the single advisor disclosure", () => {
    render(
      <HomeSection strings={strings} plan={planWithMove()} {...handlers()} />,
    );
    expect(screen.getByText(/£43,750/)).toBeInTheDocument();
    expect(screen.getByText(/Confirm with your advisor/)).toBeInTheDocument();
  });

  it("adds sale and purchase events from the two buttons", async () => {
    const user = userEvent.setup();
    const h = handlers();
    render(<HomeSection strings={strings} plan={createExamplePlan()} {...h} />);
    await user.click(screen.getByRole("button", { name: s.addSell }));
    await user.click(screen.getByRole("button", { name: s.addBuy }));
    expect(h.onAddEvent.mock.calls).toEqual([["sell-home"], ["buy-home"]]);
  });

  it("edits the home value and mortgage and toggles the mortgage off", async () => {
    const user = userEvent.setup();
    const h = handlers();
    render(<HomeSection strings={strings} plan={planWithMove()} {...h} />);
    await user.click(screen.getByLabelText(s.hasMortgage));
    expect(h.onHomeChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mortgage: undefined }),
    );
    const value = screen.getByLabelText(s.value);
    await user.clear(value);
    await user.type(value, "800000");
    expect(h.onHomeChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: 800_000 }),
    );
  });

  it("allows the counted-equity toggle", async () => {
    const user = userEvent.setup();
    const h = handlers();
    render(<HomeSection strings={strings} plan={planWithMove()} {...h} />);
    await user.click(screen.getByLabelText(s.countEquity));
    expect(h.onHomeChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ countEquityAtRetirement: true }),
    );
  });

  it("warns when a purchase is dated while a home is still owned", () => {
    const plan = planWithMove();
    plan.lifeEvents = plan.lifeEvents?.slice(1);
    render(<HomeSection strings={strings} plan={plan} {...handlers()} />);
    expect(
      screen.getByText(s.warnings["buy-while-owning"]),
    ).toBeInTheDocument();
  });

  it("confirms before removing an event", async () => {
    const user = userEvent.setup();
    const h = handlers();
    render(<HomeSection strings={strings} plan={planWithMove()} {...h} />);
    await user.click(screen.getAllByRole("button", { name: s.removeEvent })[0]);
    await user.click(
      screen.getByRole("button", { name: strings.data.confirm }),
    );
    expect(h.onRemoveEvent).toHaveBeenCalledWith("sell");
  });

  it("applies no stamp duty line to a USD purchase", () => {
    const plan = planWithMove();
    plan.lifeEvents = [{ ...plan.lifeEvents![1], currency: "USD" } as never];
    plan.home = undefined;
    render(<HomeSection strings={strings} plan={plan} {...handlers()} />);
    expect(screen.getByText(s.noStampDuty)).toBeInTheDocument();
  });

  it("has no structural accessibility issues", () => {
    const { container } = render(
      <HomeSection strings={strings} plan={planWithMove()} {...handlers()} />,
    );
    expectNoStructuralA11yIssues(container);
  });
});
