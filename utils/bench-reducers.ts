// Factory that returns the three reducer keys every example benchmark needs:
//
//   <ns>/blast        — does the heavy work (user supplies the body)
//   <ns>/bench-report — stores { ms, ops } after a blast finishes
//   <ns>/bench-tick   — increments the render counter
//
// Each example page is wired into a namespace (e.g. "todo", "toggle") so the
// keys don't collide when all pages are registered against global state.

export interface BenchFields {
  benchRenders: number
  benchMs: number
  benchOps: number
}

export const initialBench: BenchFields = {
  benchRenders: 0,
  benchMs: 0,
  benchOps: 0,
}

export function benchReducers<S extends BenchFields>(ns: string, body: (s: S) => S) {
  return {
    [`${ns}/blast`]: (s: S) => body(s),
    [`${ns}/bench-report`]: (s: S, payload: unknown) => {
      const p = payload as { ms: number; ops: number }
      return {
        ...s,
        benchMs: p.ms,
        benchOps: p.ops,
        benchRenders: s.benchRenders + 1,
      }
    },
  } as Record<string, (s: S, payload?: unknown) => S>
}
