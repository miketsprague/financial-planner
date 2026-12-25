import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { getLocaleStrings } from "@/locales";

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
  it("shows neither feature by default", async () => {
    vi.stubEnv("NEXT_PUBLIC_FF_HEADLINE_V2", "true");
    await renderHome();
    expect(screen.queryByTestId("dual-currency")).not.toBeInTheDocument();
    expect(screen.queryByText(strings.survivor.title)).not.toBeInTheDocument();
  });

  it("shows the dual-currency headline and edits the plan's FX rate when on", async () => {
    vi.stubEnv("NEXT_PUBLIC_FF_HEADLINE_V2", "true");
    window.localStorage.setItem("fp.flags.dualCurrencyHeadline", "true");
    await renderHome();
    expect(screen.getByTestId("dual-currency")).toBeInTheDocument();
    const rate = screen.getAllByLabelText(strings.dualCurrency.rateLabel)[0];
    fireEvent.change(rate, { target: { value: "0.5" } });
    expect(screen.getByTestId("dual-approx")).toHaveTextContent(
      "0.5 GBP per USD",
    );
  });

  it("shows the survivor case when on, prompting for a partner on a single-person plan", async () => {
    window.localStorage.setItem("fp.flags.survivorCase", "true");
    await renderHome();
    expect(screen.getByText(strings.survivor.noHousehold)).toBeInTheDocument();
  });
});
