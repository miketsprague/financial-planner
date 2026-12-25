/**
 * Keep list items in the order they were first seen. Items that appear later
 * are appended in their incoming order and removed items drop out, so editing
 * an item (e.g. reassigning an account's owner, which moves it between the
 * underlying lists) never reorders what the user sees.
 */
export function stableOrderIds(
  previousIds: readonly string[],
  currentIds: readonly string[],
): string[] {
  const present = new Set(currentIds);
  const kept = previousIds.filter((id) => present.has(id));
  const known = new Set(kept);
  return [...kept, ...currentIds.filter((id) => !known.has(id))];
}

/** Order `items` by `orderIds`; ids missing from `orderIds` go last. */
export function sortByStableOrder<T extends { id: string }>(
  items: readonly T[],
  orderIds: readonly string[],
): T[] {
  const index = new Map(orderIds.map((id, i) => [id, i]));
  return [...items].sort(
    (a, b) => (index.get(a.id) ?? Infinity) - (index.get(b.id) ?? Infinity),
  );
}
