import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useStagedResult } from "./useStagedResult";
import type { Staged } from "@/lib/retirement-sensitivity";

function stageSum(input: number[]): Staged<number> | null {
  if (input.length === 0) return null;
  let total = 0;
  return {
    jobs: input.map((n) => () => {
      total += n;
    }),
    result: () => total,
  };
}

describe("useStagedResult", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is not ready until the staged jobs have run, one per macrotask", () => {
    const input = [1, 2, 3];
    const { result } = renderHook(() => useStagedResult(input, stageSum));
    expect(result.current.ready).toBe(false);
    act(() => vi.advanceTimersByTime(0));
    expect(result.current.ready).toBe(false);
    act(() => vi.runAllTimers());
    expect(result.current).toMatchObject({
      ready: true,
      result: 6,
      inputOfResult: input,
    });
  });

  it("reports a null result for an input that cannot be computed", () => {
    const { result } = renderHook(() => useStagedResult([], stageSum));
    act(() => vi.runAllTimers());
    expect(result.current).toMatchObject({ ready: true, result: null });
  });

  it("cancels a run in progress when the input changes", () => {
    const first = [10, 10];
    const second = [1, 1];
    const { result, rerender } = renderHook(
      ({ input }) => useStagedResult(input, stageSum),
      { initialProps: { input: first } },
    );
    act(() => vi.advanceTimersByTime(0));
    rerender({ input: second });
    act(() => vi.runAllTimers());
    expect(result.current.result).toBe(2);
    expect(result.current.inputOfResult).toBe(second);
  });
});
