"use client";

import { useEffect, useState } from "react";
import type { Staged } from "@/lib/retirement-sensitivity";

type State<R> = { input: unknown; result: R | null } | null;

/**
 * Runs a staged calculation for `input` one small job per macrotask, so the
 * main thread stays free for typing while it works. A newer `input` cancels
 * the run in progress. `result` is the last finished value (and `null` when
 * the input is not computable); `inputOfResult` says which input it is for.
 */
export function useStagedResult<I, R>(
  input: I,
  stage: (input: I) => Staged<R> | null,
): { result: R | null; inputOfResult: I | undefined; ready: boolean } {
  const [state, setState] = useState<State<R>>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let staged: Staged<R> | null | undefined;
    let index = 0;
    const step = () => {
      if (cancelled) return;
      if (staged === undefined) staged = stage(input);
      if (staged === null) {
        setState({ input, result: null });
      } else if (index < staged.jobs.length) {
        staged.jobs[index++]();
        timer = setTimeout(step, 0);
      } else {
        setState({ input, result: staged.result() });
      }
    };
    timer = setTimeout(step, 0);
    return () => {
      cancelled = true;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [input, stage]);

  return {
    result: state?.result ?? null,
    inputOfResult: state?.input as I | undefined,
    ready: state !== null,
  };
}
