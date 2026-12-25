import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";
import { createExamplePlan } from "@/lib/example-plan";
import { createDefaultHousehold } from "@/lib/household-edit";
import { serializePlanEnvelope } from "@/lib/plan-storage";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

// Default-on flags render the full dashboard, which is slow under coverage.
vi.setConfig({ testTimeout: 30_000 });

function makeStore() {
  const store = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      store.delete(key);
    }),
  };
}

// usePlanState relies on window.localStorage — stub it out for tests.
beforeEach(() => {
  vi.stubGlobal("localStorage", makeStore());
});

// Recharts' ResponsiveContainer needs real layout dimensions that jsdom/happy-dom
// don't provide; mock a stable size so the chart renders without warnings.
vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 800, height: 400 }}>{children}</div>
    ),
  };
});

describe("Home page", () => {
  it("renders the app title", () => {
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: /Financial Planner/i }),
    ).toBeInTheDocument();
  });

  it("renders the dashboard metrics", () => {
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: /Dashboard/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Net worth/i)).toBeInTheDocument();
  });

  it("renders every focused editing section", () => {
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: /^Who is in the plan\?$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /^Income and cash flow$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /^Accounts$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /^Future goals$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /^Retirement benefits$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /^Assumptions$/i }),
    ).toBeInTheDocument();
  });

  it("renders the cross-border guide and disclaimer", () => {
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: /Cross-border guide/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/general educational estimates only/i),
    ).toBeInTheDocument();
  });

  it("renders the example plan's accounts by default", () => {
    render(<Home />);
    expect(
      screen.getAllByDisplayValue(/UK workplace pension/i).length,
    ).toBeGreaterThan(0);
  });
});

describe("Home page accessibility", () => {
  it("has no structural a11y issues, one h1 and a skip link", () => {
    const { container } = render(<Home />);
    expectNoStructuralA11yIssues(container);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: /skip/i })).toHaveAttribute(
      "href",
      "#main-content",
    );
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });
});

describe("Home page consolidated core", () => {
  it("shows one advisor disclosure, the after-tax number and every section by default", () => {
    vi.stubGlobal("localStorage", makeStore());
    render(<Home />);
    expect(screen.getAllByTestId("advisor-disclosure")).toHaveLength(1);
    expect(screen.getByTestId("required-pot")).toBeInTheDocument();
    expect(screen.getByTestId("tax-caveat")).toBeInTheDocument();
    expect(screen.getByTestId("dual-currency")).toBeInTheDocument();
    expect(screen.getByLabelText("Plan for")).toHaveValue("single");
    expect(
      screen.getByRole("button", { name: "Add a partner" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/unverified/i)).not.toBeInTheDocument();
  });
});

describe("Home page household mode", () => {
  const PLAN_KEY = "financial-planner:us-uk-plan:v1";

  function seedHouseholdPlan() {
    const plan = createExamplePlan();
    const store = makeStore();
    store.setItem(
      PLAN_KEY,
      serializePlanEnvelope({
        ...plan,
        household: createDefaultHousehold(plan),
      }),
    );
    vi.stubGlobal("localStorage", store);
  }

  it("shows the household editor and no notice for a single-person plan by default", () => {
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: "Who is in the plan?" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("household-notice-unsupported")).toBeNull();
  });

  it("always shows the partner editor for a household plan", () => {
    seedHouseholdPlan();
    render(<Home />);
    expect(screen.getByLabelText("Plan for")).toHaveValue("couple");
    expect(screen.getByRole("group", { name: "Partner" })).toBeVisible();
  });

  it("shows the household editor, owner selectors and partner benefits", async () => {
    seedHouseholdPlan();
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: "Who is in the plan?" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("household-notice-unsupported")).toBeNull();
    expect(screen.getAllByLabelText("Owner").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: /Partner's retirement benefits/ }),
    ).toBeInTheDocument();
  });

  it("lets the user add a partner and reassign an account to joint", async () => {
    const user = userEvent.setup();
    const store = makeStore();
    vi.stubGlobal("localStorage", store);
    render(<Home />);
    await user.selectOptions(
      screen.getByLabelText("Plan for"),
      "Me and a partner",
    );
    const owner = screen.getAllByLabelText("Owner")[0];
    await user.selectOptions(owner, "Joint");
    expect(screen.getAllByLabelText("Owner")[0]).toBeInTheDocument();
    const saved = JSON.parse(store.getItem(PLAN_KEY)!);
    expect(saved.plan.household.jointAccounts).toHaveLength(1);
  }, 30_000);

  it("explains invalid partner ages instead of showing numbers", () => {
    const plan = createExamplePlan();
    const household = createDefaultHousehold(plan);
    household.partner!.retirementAge = household.partner!.currentAge - 1;
    const store = makeStore();
    store.setItem(PLAN_KEY, serializePlanEnvelope({ ...plan, household }));
    vi.stubGlobal("localStorage", store);
    render(<Home />);
    expect(screen.getByTestId("household-notice-invalid")).toBeVisible();
  });

  it("works together with the headline v2 hero", async () => {
    seedHouseholdPlan();
    vi.resetModules();
    const { default: HomeV2 } = await import("./page");
    render(<HomeV2 />);
    expect(await screen.findByTestId("required-pot")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Who is in the plan?" }),
    ).toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});

describe("Home page scenarios UI", () => {
  const SCENARIOS_KEY = "financial-planner:scenarios:v1";

  it("always shows the scenario and sensitivity sections", () => {
    vi.stubGlobal("localStorage", makeStore());
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: "Compare scenarios" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /When could you retire/ }),
    ).toBeInTheDocument();
  });

  it("adds, persists and removes a scenario", async () => {
    const user = userEvent.setup();
    const store = makeStore();
    vi.stubGlobal("localStorage", store);
    render(<Home />);
    expect(
      screen.getByRole("heading", { name: "Compare scenarios" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /When could you retire/ }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Retire 2 years later" }),
    );
    expect(screen.getAllByTestId("scenario-row")).toHaveLength(1);
    expect(JSON.parse(store.getItem(SCENARIOS_KEY)!).scenarios).toHaveLength(1);

    await user.click(
      screen.getByRole("button", { name: "Remove Retire 2 years later" }),
    );
    await user.click(screen.getByRole("button", { name: "Remove scenario" }));
    expect(screen.queryByTestId("scenario-row")).toBeNull();
  }, 30_000);
});

describe("Home page layout order", () => {
  it("reads answer, then inputs, then details, then workings", () => {
    render(<Home />);
    const at = (id: string) => {
      const el = document.getElementById(id);
      if (!el) throw new Error(`missing #${id}`);
      return el;
    };
    const order = [
      "your-number",
      "household",
      "cash-flow",
      "accounts",
      "scenarios",
      "assumptions",
      "details",
      "calculation",
    ].map(at);
    order.slice(1).forEach((el, i) => {
      expect(
        order[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  it("links to each section it shows", () => {
    render(<Home />);
    const nav = screen.getByRole("navigation", { name: "Jump to" });
    for (const link of within(nav).getAllByRole("link")) {
      const id = link.getAttribute("href")?.slice(1) ?? "";
      expect(document.getElementById(id)).not.toBeNull();
    }
  });

  it("keeps the workings out of the answer block", () => {
    render(<Home />);
    const answer = document.getElementById("your-number")!;
    expect(answer.querySelector('[data-testid="tax-caveat"]')).toBeNull();
    expect(
      document
        .getElementById("calculation")!
        .querySelector('[data-testid="tax-caveat"]'),
    ).not.toBeNull();
  });
});
