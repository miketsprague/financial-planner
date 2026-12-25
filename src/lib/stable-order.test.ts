import { describe, expect, it } from "vitest";
import { sortByStableOrder, stableOrderIds } from "./stable-order";

describe("stableOrderIds", () => {
  it("keeps the first-seen order when items are reshuffled", () => {
    expect(stableOrderIds(["a", "b", "c"], ["c", "a", "b"])).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
  it("appends new ids and drops removed ones", () => {
    expect(stableOrderIds(["a", "b", "c"], ["a", "d", "c"])).toEqual([
      "a",
      "c",
      "d",
    ]);
  });
  it("starts from the incoming order", () => {
    expect(stableOrderIds([], ["x", "y"])).toEqual(["x", "y"]);
  });
});

describe("sortByStableOrder", () => {
  it("sorts by the supplied order, unknown ids last", () => {
    const items = [{ id: "c" }, { id: "z" }, { id: "a" }];
    expect(sortByStableOrder(items, ["a", "b", "c"]).map((i) => i.id)).toEqual([
      "a",
      "c",
      "z",
    ]);
  });
});
