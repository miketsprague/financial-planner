import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CheckboxField } from "./CheckboxField";
import { ConfirmDialog } from "./ConfirmDialog";
import { Tooltip } from "./Tooltip";
import { PercentField } from "./PercentField";
import { NumberField } from "./NumberField";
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

describe("NumberField input behaviour", () => {
  function Harness({ start = 5 }: { start?: number }) {
    const [value, setValue] = useState(start);
    return (
      <>
        <NumberField label="Amount" value={value} onChange={setValue} />
        <output data-testid="committed">{value}</output>
      </>
    );
  }

  it("lets the user clear the field and counts blank as 0", async () => {
    render(<Harness />);
    const input = screen.getByLabelText("Amount");
    await userEvent.clear(input);
    expect(input).toHaveValue("");
    expect(screen.getByTestId("committed")).toHaveTextContent("0");
  });

  it("does not force a leading 0 when typing a new number", async () => {
    render(<Harness start={0} />);
    const input = screen.getByLabelText("Amount");
    await userEvent.click(input);
    await userEvent.keyboard("250");
    expect(input).toHaveValue("250");
    await userEvent.clear(input);
    await userEvent.keyboard("0042");
    expect(input).toHaveValue("42");
  });

  it("selects the whole value on focus so typing replaces it", async () => {
    render(<Harness start={1000} />);
    const input = screen.getByLabelText("Amount");
    await userEvent.click(input);
    await userEvent.keyboard("7");
    expect(input).toHaveValue("7");
    expect(screen.getByTestId("committed")).toHaveTextContent("7");
  });

  it("accepts decimals and rejects letters", async () => {
    render(<Harness start={0} />);
    const input = screen.getByLabelText("Amount");
    await userEvent.click(input);
    await userEvent.keyboard("1x2.5");
    expect(input).toHaveValue("12.5");
    expect(screen.getByTestId("committed")).toHaveTextContent("12.5");
  });

  it("only allows a minus sign when negatives are valid", async () => {
    const { rerender } = render(
      <NumberField label="Amount" value={0} min={0} onChange={vi.fn()} />,
    );
    await userEvent.type(screen.getByLabelText("Amount"), "-3");
    expect(screen.getByLabelText("Amount")).toHaveValue("3");
    rerender(<Harness start={0} />);
    const input = screen.getByLabelText("Amount");
    await userEvent.clear(input);
    await userEvent.keyboard("-3");
    expect(input).toHaveValue("-3");
    expect(screen.getByTestId("committed")).toHaveTextContent("-3");
  });

  it("groups thousands only when not focused", async () => {
    render(<Harness start={1234567} />);
    const input = screen.getByLabelText("Amount");
    expect(input).toHaveValue("1,234,567");
    await userEvent.click(input);
    expect(input).toHaveValue("1234567");
    await userEvent.tab();
    expect(input).toHaveValue("1,234,567");
  });

  it("steps with the arrow keys within min and max", async () => {
    const onChange = vi.fn();
    render(
      <NumberField
        label="Amount"
        value={9}
        min={0}
        max={10}
        step={2}
        onChange={onChange}
      />,
    );
    await userEvent.click(screen.getByLabelText("Amount"));
    await userEvent.keyboard("{ArrowUp}");
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it("shows the currency symbol and code for money fields", () => {
    const { rerender } = render(
      <NumberField
        label="Income"
        value={1}
        currency="GBP"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId("currency-code")).toHaveTextContent("GBP");
    expect(screen.getByText("£")).toBeInTheDocument();
    rerender(
      <NumberField
        label="Income"
        value={1}
        currency="USD"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId("currency-code")).toHaveTextContent("USD");
    expect(screen.getByText("$")).toBeInTheDocument();
  });
});
