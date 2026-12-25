import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountsSection } from "./accounts/AccountsSection";
import { BenefitsSection } from "./benefits/BenefitsSection";
import { ProfileSection } from "./profile/ProfileSection";
import { AssumptionsSection } from "./assumptions/AssumptionsSection";
import { NumberField } from "./ui/NumberField";
import { TextField } from "./ui/TextField";
import { SectionCard } from "./ui/SectionCard";
import { getLocaleStrings } from "@/locales";
import { createExamplePlan } from "@/lib/example-plan";
import { expectNoStructuralA11yIssues } from "@/test-a11y";

const strings = getLocaleStrings("en-GB");

/** Edits every control inside the container, returning how many were edited. */
async function editEveryControl(container: HTMLElement): Promise<number> {
  const user = userEvent.setup();
  let edited = 0;
  for (const el of Array.from(
    container.querySelectorAll<HTMLElement>("input, select"),
  )) {
    if (el instanceof HTMLSelectElement) {
      const next = Array.from(el.options).find((o) => o.value !== el.value);
      if (next) await user.selectOptions(el, next.value);
    } else if (el.getAttribute("type") === "checkbox") {
      await user.click(el);
    } else if (el.getAttribute("inputmode") === "decimal") {
      fireEvent.change(el, { target: { value: "7.5" } });
    } else {
      fireEvent.change(el, { target: { value: "edited" } });
    }
    edited += 1;
  }
  return edited;
}

describe("editing sections", () => {
  const plan = createExamplePlan();

  it("AccountsSection reports an update for every field and removes on confirm", async () => {
    const onUpdate = vi.fn();
    const onRemove = vi.fn();
    const onAdd = vi.fn();
    const { container } = render(
      <AccountsSection
        strings={strings}
        accounts={plan.accounts.slice(0, 1)}
        onAdd={onAdd}
        onUpdate={onUpdate}
        onRemove={onRemove}
      />,
    );
    expectNoStructuralA11yIssues(container);
    const edited = await editEveryControl(container);
    expect(onUpdate).toHaveBeenCalledTimes(edited);

    await userEvent.click(
      screen.getByRole("button", { name: strings.accounts.add }),
    );
    expect(onAdd).toHaveBeenCalledOnce();
    await userEvent.click(
      screen.getByRole("button", { name: strings.accounts.remove }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: strings.data.confirm }),
    );
    expect(onRemove).toHaveBeenCalledWith(plan.accounts[0].id);
  });

  it("AccountsSection shows the empty state and cancel keeps the account", async () => {
    const onRemove = vi.fn();
    const { rerender } = render(
      <AccountsSection
        strings={strings}
        accounts={[]}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText(strings.accounts.empty)).toBeInTheDocument();
    rerender(
      <AccountsSection
        strings={strings}
        accounts={plan.accounts.slice(0, 1)}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={onRemove}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: strings.accounts.remove }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: strings.data.cancel }),
    );
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("BenefitsSection reports an update for every field and handles add/remove", async () => {
    const onUpdate = vi.fn();
    const onRemove = vi.fn();
    const onAdd = vi.fn();
    const { container } = render(
      <BenefitsSection
        strings={strings}
        benefits={plan.benefits.slice(0, 1)}
        onAdd={onAdd}
        onUpdate={onUpdate}
        onRemove={onRemove}
      />,
    );
    expectNoStructuralA11yIssues(container);
    const edited = await editEveryControl(container);
    expect(onUpdate).toHaveBeenCalledTimes(edited);
    await userEvent.click(
      screen.getByRole("button", { name: strings.benefits.add }),
    );
    expect(onAdd).toHaveBeenCalledOnce();
    await userEvent.click(
      screen.getByRole("button", { name: strings.benefits.remove }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: strings.data.confirm }),
    );
    expect(onRemove).toHaveBeenCalledWith(plan.benefits[0].id);
  });

  it("BenefitsSection shows the empty state", () => {
    render(
      <BenefitsSection
        strings={strings}
        benefits={[]}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByText(strings.benefits.empty)).toBeInTheDocument();
  });

  it("ProfileSection and AssumptionsSection report every field edit", async () => {
    const onProfile = vi.fn();
    const profile = render(
      <ProfileSection
        strings={strings}
        profile={plan.profile}
        onChange={onProfile}
      />,
    );
    const profileEdits = await editEveryControl(profile.container);
    expect(onProfile).toHaveBeenCalledTimes(profileEdits);
    profile.unmount();

    const onAssumptions = vi.fn();
    const assumptions = render(
      <AssumptionsSection
        strings={strings}
        assumptions={plan.assumptions}
        onChange={onAssumptions}
      />,
    );
    const assumptionEdits = await editEveryControl(assumptions.container);
    expect(onAssumptions).toHaveBeenCalledTimes(assumptionEdits);
  });
});

describe("form field states", () => {
  it("NumberField and TextField expose hints, errors and affixes accessibly", () => {
    const { container } = render(
      <>
        <NumberField
          label="Amount"
          value={Number.NaN}
          onChange={vi.fn()}
          hint="A hint"
          error="Too big"
          prefix="£"
          suffix="pa"
        />
        <TextField
          label="Name"
          value=""
          onChange={vi.fn()}
          hint="Name hint"
          error="Required"
          placeholder="Type"
        />
      </>,
    );
    const amount = screen.getByLabelText("Amount");
    expect(amount).toBeInvalid();
    expect(amount).toHaveAccessibleDescription("A hint Too big");
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription(
      "Name hint Required",
    );
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expectNoStructuralA11yIssues(container);
  });

  it("NumberField maps a cleared input to 0", () => {
    const onChange = vi.fn();
    render(<NumberField label="Amount" value={5} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Amount"), {
      target: { value: "" },
    });
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it("SectionCard labels its region and omits the label without an id", () => {
    const { rerender } = render(
      <SectionCard id="x" title="Title" actions={<button>Act</button>}>
        body
      </SectionCard>,
    );
    expect(screen.getByRole("region", { name: "Title" })).toBeInTheDocument();
    rerender(<SectionCard title="Title">body</SectionCard>);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
