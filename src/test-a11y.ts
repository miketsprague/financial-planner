import { within } from "@testing-library/react";

/**
 * Lightweight structural accessibility checks (no axe dependency): every
 * form control and button has an accessible name, images have alt text, and
 * heading levels never skip downwards.
 */
export function expectNoStructuralA11yIssues(container: HTMLElement): void {
  const problems: string[] = [];

  container
    .querySelectorAll<HTMLElement>("input, select, textarea")
    .forEach((el) => {
      if (el.getAttribute("type") === "file" || el.hidden) return;
      const labelled =
        (el as HTMLInputElement).labels?.length ||
        el.getAttribute("aria-label") ||
        el.getAttribute("aria-labelledby");
      if (!labelled) problems.push(`unlabelled control: ${el.outerHTML}`);
    });

  within(container)
    .queryAllByRole("button")
    .forEach((el) => {
      if (!(el.textContent?.trim() || el.getAttribute("aria-label"))) {
        problems.push(`button without name: ${el.outerHTML}`);
      }
    });

  container.querySelectorAll("img").forEach((el) => {
    if (!el.hasAttribute("alt")) problems.push(`img without alt: ${el.src}`);
  });

  let previous = 0;
  container.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((el) => {
    const level = Number(el.tagName[1]);
    if (previous && level > previous + 1) {
      problems.push(`heading level skipped before: ${el.textContent}`);
    }
    previous = level;
  });

  const ids = new Set<string>();
  container.querySelectorAll("[id]").forEach((el) => {
    if (ids.has(el.id)) problems.push(`duplicate id: ${el.id}`);
    ids.add(el.id);
  });

  if (problems.length > 0) throw new Error(problems.join("\n"));
}
