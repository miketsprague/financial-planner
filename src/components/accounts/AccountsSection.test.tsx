import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountsSection } from "./AccountsSection";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";

const strings = getLocaleStrings("en-GB");

describe("AccountsSection", () => {
  it("renders the empty state when there are no accounts", () => {
    render(
      <AccountsSection
        strings={strings}
        accounts={[]}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByText(/No accounts yet/i)).toBeInTheDocument();
  });

  it("calls onAdd when the add button is clicked", async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(
      <AccountsSection
        strings={strings}
        accounts={[]}
        onAdd={onAdd}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: strings.accounts.add }),
    );
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it("shows a PFIC consideration note for an ISA account", () => {
    const accounts = createExamplePlan().accounts.filter(
      (a) => a.type === "uk-isa",
    );
    render(
      <AccountsSection
        strings={strings}
        accounts={accounts}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByText(/PFIC/i)).toBeInTheDocument();
  });

  it("calls onUpdate when a field changes", async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const accounts = [createExamplePlan().accounts[0]];
    render(
      <AccountsSection
        strings={strings}
        accounts={accounts}
        onAdd={vi.fn()}
        onUpdate={onUpdate}
        onRemove={vi.fn()}
      />,
    );
    const nameInput = screen.getByLabelText(strings.accounts.name);
    await user.clear(nameInput);
    await user.type(nameInput, "X");
    expect(onUpdate).toHaveBeenCalled();
  });

  it("requires confirmation before removing an account", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const accounts = [createExamplePlan().accounts[0]];
    render(
      <AccountsSection
        strings={strings}
        accounts={accounts}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={onRemove}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: strings.accounts.remove }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(onRemove).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("button", { name: strings.data.confirm }),
    );
    expect(onRemove).toHaveBeenCalledWith(accounts[0].id);
  });

  it("cancels removal without calling onRemove", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const accounts = [createExamplePlan().accounts[0]];
    render(
      <AccountsSection
        strings={strings}
        accounts={accounts}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={onRemove}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: strings.accounts.remove }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: strings.data.cancel }),
    );
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows an owner selector only in household mode and reports changes", async () => {
    const user = userEvent.setup();
    const plan = createExamplePlan();
    const onOwnerChange = vi.fn();
    const { rerender } = render(
      <AccountsSection
        strings={strings}
        accounts={plan.accounts}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText("Owner")).not.toBeInTheDocument();

    rerender(
      <AccountsSection
        strings={strings}
        accounts={plan.accounts}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
        owners={Object.fromEntries(plan.accounts.map((a) => [a.id, "primary"]))}
        onOwnerChange={onOwnerChange}
      />,
    );
    await user.selectOptions(screen.getAllByLabelText("Owner")[0], "Joint");
    expect(onOwnerChange).toHaveBeenCalledWith(plan.accounts[0].id, "joint");
  });

  it("shows each account's currency on its money fields", () => {
    const accounts = createExamplePlan().accounts.slice(0, 2);
    accounts[0] = { ...accounts[0], currency: "USD" };
    accounts[1] = { ...accounts[1], currency: "GBP" };
    render(
      <AccountsSection
        strings={strings}
        accounts={accounts}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    const codes = screen
      .getAllByTestId("currency-code")
      .map((el) => el.textContent);
    expect(codes).toEqual(["USD", "USD", "GBP", "GBP"]);
  });

  it("keeps cards in place when the incoming order changes", () => {
    const accounts = createExamplePlan().accounts.slice(0, 3);
    const names = () =>
      screen
        .getAllByLabelText(strings.accounts.name)
        .map((el) => (el as HTMLInputElement).value);
    const props = {
      strings,
      onAdd: vi.fn(),
      onUpdate: vi.fn(),
      onRemove: vi.fn(),
    };
    const { rerender } = render(
      <AccountsSection {...props} accounts={accounts} />,
    );
    const before = names();
    rerender(<AccountsSection {...props} accounts={[...accounts].reverse()} />);
    expect(names()).toEqual(before);
  });
});
