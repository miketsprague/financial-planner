import { test, expect } from "@playwright/test";

test.describe("happy path", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!window.sessionStorage.getItem("e2e-seeded")) {
        window.localStorage.clear();
        window.sessionStorage.setItem("e2e-seeded", "1");
      }
      window.localStorage.setItem("fp.flags.requiredPortfolio", "true");
    });
    await page.goto("/");
  });

  test("example plan shows your number, and edits update the outputs", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: /Financial Planner/i }),
    ).toBeVisible();

    const requiredPot = page.getByTestId("required-pot");
    await expect(requiredPot).toBeVisible();
    await expect(requiredPot).toHaveText(/\d/);
    const before = await requiredPot.innerText();

    const retirementAge = page.getByLabel("Planned retirement age");
    const currentValue = Number(await retirementAge.inputValue());
    await retirementAge.fill(String(currentValue + 5));

    await expect(requiredPot).not.toHaveText(before);

    await page.getByRole("button", { name: "Reset to example plan" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Confirm" })
      .click();
    await expect(requiredPot).toHaveText(before);
    await expect(retirementAge).toHaveValue(String(currentValue));
  });

  test("edits persist across a reload", async ({ page }) => {
    const currentAge = page.getByLabel("Current age");
    await currentAge.fill("41");
    await page.reload();
    await expect(page.getByLabel("Current age")).toHaveValue("41");
  });
});
