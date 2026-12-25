import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CheckboxField } from "./CheckboxField";
import { ConfirmDialog } from "./ConfirmDialog";
import { Tooltip } from "./Tooltip";
import { PercentField } from "./PercentField";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

describe("CheckboxField", () => {
  it("is labelled, shows its hint and reports changes", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <CheckboxField
        label="Include tax"
        hint="Optional"
        checked={false}
        onChange={onChange}
      />,
    );
    await userEvent.click(screen.getByLabelText("Include tax"));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByLabelText("Include tax")).toHaveAccessibleDescription(
      "Optional",
    );
    expectNoStructuralA11yIssues(container);
  });
});

describe("ConfirmDialog", () => {
  const props = {
    title: "Sure?",
    body: "This replaces data.",
    confirmLabel: "Yes",
    cancelLabel: "No",
  };

  it("renders nothing when closed", () => {
    render(
      <ConfirmDialog
        {...props}
        open={false}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("is an accessible dialog that focuses confirm and handles actions", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      <ConfirmDialog
        {...props}
        open
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Sure?" });
    expect(dialog).toHaveAccessibleDescription("This replaces data.");
    expect(screen.getByRole("button", { name: "Yes" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "No" }));
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(2);
    expectNoStructuralA11yIssues(container);
  });
});

describe("Tooltip", () => {
  it("shows content on hover/focus and hides it afterwards", async () => {
    render(
      <Tooltip content="Helpful">
        <button type="button">Info</button>
      </Tooltip>,
    );
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await userEvent.hover(screen.getByRole("button", { name: "Info" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Helpful");
    await userEvent.unhover(screen.getByRole("button", { name: "Info" }));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    await userEvent.tab();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});

describe("PercentField", () => {
  it("reports edits as a fraction and stays labelled", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <PercentField label="Inflation" value={0.02} onChange={onChange} />,
    );
    const input = screen.getByLabelText("Inflation");
    fireEvent.change(input, { target: { value: "3" } });
    expect(onChange).toHaveBeenLastCalledWith(0.03);
    expectNoStructuralA11yIssues(container);
  });
});
