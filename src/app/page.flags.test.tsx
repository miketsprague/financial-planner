import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { getLocaleStrings } from "@/locales";

// Default-on flags render the full dashboard, which is slow under coverage.
vi.setConfig({ testTimeout: 30_000 });

const strings = getLocaleStrings("en-GB");

beforeEach(() => {
  vi.resetModules();
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function renderHome() {
  const { default: Home } = await import("./page");
  return render(<Home />);
}

describe("Home survivor and dual-currency flags", () => {
  it("shows both features by default", async () => {
    await renderHome();
    expect(screen.getByTestId("dual-currency")).toBeInTheDocument();
    expect(screen.getByText(strings.survivor.title)).toBeInTheDocument();
  });

  it("hides both features when explicitly turned off", async () => {
    window.localStorage.setItem("fp.flags.dualCurrencyHeadline", "false");
    window.localStorage.setItem("fp.flags.survivorCase", "false");
    await renderHome();
    expect(screen.queryByTestId("dual-currency")).not.toBeInTheDocument();
    expect(screen.queryByText(strings.survivor.title)).not.toBeInTheDocument();
  });

  it("falls back to the legacy dashboard when headline V2 is explicitly off", async () => {
    window.localStorage.setItem("fp.flags.headlineV2", "false");
    await renderHome();
    expect(screen.queryByTestId("required-pot")).not.toBeInTheDocument();
  });

  it("shows the dual-currency headline and edits the plan's FX rate when on", async () => {
    await renderHome();
    expect(screen.getByTestId("dual-currency")).toBeInTheDocument();
    const rate = screen.getAllByLabelText(strings.dualCurrency.rateLabel)[0];
    fireEvent.change(rate, { target: { value: "0.5" } });
    expect(screen.getByTestId("dual-approx")).toHaveTextContent(
      "0.5 GBP per USD",
    );
  });

  it("shows the survivor case when on, prompting for a partner on a single-person plan", async () => {
    await renderHome();
    expect(screen.getByText(strings.survivor.noHousehold)).toBeInTheDocument();
  });

  it("defaults a fresh profile to a US person and adds a partner from the survivor card", async () => {
    await renderHome();
    expect(screen.getByLabelText(strings.household.usPerson)).toBeChecked();
    expect(
      screen.getByRole("heading", { name: strings.household.title }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: strings.survivor.addPartner }),
    );
    expect(
      await screen.findByLabelText(strings.household.partnerName),
    ).toBeInTheDocument();
    const partnerUs = screen.getAllByLabelText(strings.household.usPerson)[1];
    expect(partnerUs).toBeChecked();
  });
});
