import { html } from '../src/index'
import { h, hFragment, resetComponentIds } from '../src/h'
import { mountDOM } from '../src/mount-dom'
import { patchDOM } from '../src/patch-dom'
import { destroyDOM } from '../src/destroy-dom'
import type { State } from '../interfaces'
import type { Emit } from '../src/index'
import { PageLayout } from '../layouts'
import { scheduleRender } from '../utils/var'

const { div, h1, h2, p, button, span, table, thead, tbody, tr, th, td } = html

// ── Types ──────────────────────────────────────────────────────────────────

interface BenchResult {
  name: string
  n: number
  ms: number
  ops: number
}

// ── Benchmark runners ──────────────────────────────────────────────────────

function timed(fn: () => void): number {
  const t0 = performance.now()
  fn()
  return performance.now() - t0
}

function buildList(n: number, prefix = 'Item') {
  return hFragment(
    Array.from({ length: n }, (_, i) =>
      h('div', { class: 'bench-item' }, [h('span', {}, [`${prefix} #${i + 1}`])])
    )
  )
}

function buildListShuffled(n: number) {
  const indices = Array.from({ length: n }, (_, i) => i + 1)
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[indices[i], indices[j]] = [indices[j], indices[i]]
  }
  return hFragment(
    indices.map((idx) =>
      h('div', { class: 'bench-item', key: idx }, [h('span', {}, [`Item #${idx}`])])
    )
  )
}

function runMount(n: number): BenchResult {
  const container = document.createElement('div')
  document.body.appendChild(container)
  resetComponentIds()
  const vdom = buildList(n, 'Item')
  const ms = timed(() => mountDOM(vdom, container))
  destroyDOM(vdom)
  container.remove()
  return {
    name: `Mount ${n.toLocaleString()} nodes`,
    n,
    ms,
    ops: Math.round(n / (ms / 1000)),
  }
}

function runPatch(n: number): BenchResult {
  const container = document.createElement('div')
  document.body.appendChild(container)
  resetComponentIds()
  const old = buildList(n, 'Before')
  mountDOM(old, container)
  resetComponentIds()
  const next = buildList(n, 'After')
  const ms = timed(() => patchDOM(old, next, container))
  destroyDOM(next)
  container.remove()
  return {
    name: `Patch ${n.toLocaleString()} nodes`,
    n,
    ms,
    ops: Math.round(n / (ms / 1000)),
  }
}

function runShuffle(n: number): BenchResult {
  const container = document.createElement('div')
  document.body.appendChild(container)
  resetComponentIds()
  const old = hFragment(
    Array.from({ length: n }, (_, i) =>
      h('div', { class: 'bench-item', key: i + 1 }, [h('span', {}, [`Item #${i + 1}`])])
    )
  )
  mountDOM(old, container)
  resetComponentIds()
  const shuffled = buildListShuffled(n)
  const ms = timed(() => patchDOM(old, shuffled, container))
  destroyDOM(shuffled)
  container.remove()
  return {
    name: `Shuffle ${n.toLocaleString()} keyed nodes`,
    n,
    ms,
    ops: Math.round(n / (ms / 1000)),
  }
}

function runDestroy(n: number): BenchResult {
  const container = document.createElement('div')
  document.body.appendChild(container)
  resetComponentIds()
  const vdom = buildList(n, 'Item')
  mountDOM(vdom, container)
  const ms = timed(() => destroyDOM(vdom))
  container.remove()
  return {
    name: `Destroy ${n.toLocaleString()} nodes`,
    n,
    ms,
    ops: Math.round(n / (ms / 1000)),
  }
}

// ── Component ──────────────────────────────────────────────────────────────

function createBenchmark() {
  let results: BenchResult[] = []
  let running = false
  let status = ''

  const run = async (sizes: number[], runner: (n: number) => BenchResult, label: string) => {
    if (running) return
    running = true
    results = []
    status = `Running ${label}…`
    scheduleRender()

    for (const n of sizes) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          resolve()
        })
      )
      results.push(runner(n))
      status = `${label} — ${n.toLocaleString()} done`
      scheduleRender()
    }

    running = false
    status = 'Done'
    scheduleRender()
  }

  const runAll = async () => {
    if (running) return
    running = true
    results = []
    status = 'Running all benchmarks…'
    scheduleRender()

    const suites: Array<{
      label: string
      runner: (n: number) => BenchResult
      sizes: number[]
    }> = [
      {
        label: 'Mount',
        runner: runMount,
        sizes: [100, 500, 1000, 5000, 10000],
      },
      {
        label: 'Patch',
        runner: runPatch,
        sizes: [100, 500, 1000, 5000, 10000],
      },
      { label: 'Shuffle', runner: runShuffle, sizes: [100, 500, 1000, 5000] },
      {
        label: 'Destroy',
        runner: runDestroy,
        sizes: [100, 500, 1000, 5000, 10000],
      },
    ]

    for (const suite of suites) {
      for (const n of suite.sizes) {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => {
            resolve()
          })
        )
        results.push(suite.runner(n))
        status = `${suite.label} ${n.toLocaleString()}…`
        scheduleRender()
      }
    }

    running = false
    status = `Done — ${results.length} benchmarks`
    scheduleRender()
  }

  return () =>
    div({ class: 'space-y-8' }, [
      div({ class: 'flex flex-wrap gap-2' }, [
        benchBtn(
          'Mount',
          () => run([100, 500, 1000, 5000, 10000], runMount, 'Mount'),
          'accent',
          running
        ),
        benchBtn(
          'Patch',
          () => run([100, 500, 1000, 5000, 10000], runPatch, 'Patch'),
          'accent',
          running
        ),
        benchBtn(
          'Shuffle',
          () => run([100, 500, 1000, 5000], runShuffle, 'Shuffle'),
          'accent',
          running
        ),
        benchBtn(
          'Destroy',
          () => run([100, 500, 1000, 5000, 10000], runDestroy, 'Destroy'),
          'accent',
          running
        ),
        benchBtn('Run All', runAll, 'ok', running),
      ]),

      status
        ? div(
            {
              class:
                'flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)]',
            },
            [
              running
                ? span({
                    class: 'w-2 h-2 rounded-full bg-[var(--c-ok)] animate-pulse shrink-0',
                  })
                : span({
                    class: 'w-2 h-2 rounded-full bg-[var(--c-accent)] shrink-0',
                  }),
              span({ class: 'text-xs font-mono text-[var(--c-dim)]' }, [status]),
            ]
          )
        : null,

      results.length > 0
        ? div(
            {
              class: 'rounded-xl border border-[var(--c-border)] overflow-hidden',
            },
            [
              table({ class: 'w-full text-xs' }, [
                thead({}, [
                  tr(
                    {
                      class: 'border-b border-[var(--c-border)] bg-[var(--c-bg2)]',
                    },
                    [
                      th(
                        {
                          class:
                            'text-left px-4 py-2.5 font-semibold text-[var(--c-dim)] uppercase tracking-wider text-[10px]',
                        },
                        ['Benchmark']
                      ),
                      th(
                        {
                          class:
                            'text-right px-4 py-2.5 font-semibold text-[var(--c-dim)] uppercase tracking-wider text-[10px]',
                        },
                        ['Nodes']
                      ),
                      th(
                        {
                          class:
                            'text-right px-4 py-2.5 font-semibold text-[var(--c-dim)] uppercase tracking-wider text-[10px]',
                        },
                        ['Time (ms)']
                      ),
                      th(
                        {
                          class:
                            'text-right px-4 py-2.5 font-semibold text-[var(--c-dim)] uppercase tracking-wider text-[10px]',
                        },
                        ['Nodes / sec']
                      ),
                      th(
                        {
                          class:
                            'text-right px-4 py-2.5 font-semibold text-[var(--c-dim)] uppercase tracking-wider text-[10px]',
                        },
                        ['Grade']
                      ),
                    ]
                  ),
                ]),
                tbody({}, [
                  ...results.map((r, i) =>
                    tr(
                      {
                        class: `border-b border-[var(--c-border)] ${i % 2 === 0 ? '' : 'bg-[var(--c-bg2)]/30'}`,
                      },
                      [
                        td(
                          {
                            class: 'px-4 py-2.5 font-mono text-[var(--c-text)]',
                          },
                          [r.name]
                        ),
                        td(
                          {
                            class: 'px-4 py-2.5 text-right font-mono text-[var(--c-dim)]',
                          },
                          [r.n.toLocaleString()]
                        ),
                        td(
                          {
                            class: `px-4 py-2.5 text-right font-mono font-semibold ${r.ms < 16 ? 'text-[var(--c-ok)]' : r.ms < 100 ? 'text-[var(--c-accent)]' : 'text-[var(--c-err)]'}`,
                          },
                          [r.ms.toFixed(2)]
                        ),
                        td(
                          {
                            class: 'px-4 py-2.5 text-right font-mono text-[var(--c-text)]',
                          },
                          [r.ops.toLocaleString()]
                        ),
                        td({ class: 'px-4 py-2.5 text-right' }, [grade(r.ms, r.n)]),
                      ]
                    )
                  ),
                ]),
              ]),
            ]
          )
        : div({ class: 'text-center py-12 text-[var(--c-dim)] text-sm' }, [
            'Click a benchmark button above to start measuring.',
          ]),
    ])
}

function grade(ms: number, n: number): ReturnType<typeof span> {
  const perNode = ms / n
  if (perNode < 0.01) return span({ class: 'text-[var(--c-ok)] font-bold' }, ['S'])
  if (perNode < 0.05) return span({ class: 'text-[var(--c-ok)]' }, ['A'])
  if (perNode < 0.1) return span({ class: 'text-[var(--c-accent)] font-bold' }, ['B'])
  if (perNode < 0.5) return span({ class: 'text-[var(--c-accent)]' }, ['C'])
  return span({ class: 'text-[var(--c-err)]' }, ['D'])
}

function benchBtn(label: string, handler: () => void, variant: string, disabled: boolean) {
  const styles: Record<string, string> = {
    accent:
      'bg-[var(--c-accent)]/10 border border-[var(--c-accent)]/30 text-[var(--c-accent)] hover:bg-[var(--c-accent)]/20',
    ok: 'bg-[var(--c-ok)]/10 border border-[var(--c-ok)]/20 text-[var(--c-ok)] hover:bg-[var(--c-ok)]/20',
  }
  return button(
    {
      class: `px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all ${styles[variant] ?? styles.accent} ${disabled ? 'opacity-40 pointer-events-none' : ''}`,
      on: { click: handler },
    },
    [label]
  )
}

// ── Page ───────────────────────────────────────────────────────────────────

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Benchmark']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7 max-w-xl' }, [
        'Real timing measurements for mount, patch, shuffle, and destroy. All operations run off-screen in a detached container so layout cost is excluded — this measures framework overhead only.',
      ]),
    ]),

    div(
      {
        class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] overflow-hidden mb-8',
      },
      [
        div(
          {
            class:
              'px-5 py-3 border-b border-[var(--c-border)] bg-[var(--c-bg2)] flex items-center gap-2',
          },
          [
            span({
              class: 'w-2 h-2 rounded-full bg-[var(--c-ok)] animate-pulse',
            }),
            span(
              {
                class: 'text-[11px] font-bold uppercase tracking-widest text-[var(--c-ok)]',
              },
              ['Live']
            ),
            span({ class: 'text-xs text-[var(--c-dim)]' }, [
              'results update as each suite completes',
            ]),
          ]
        ),
        div({ class: 'p-5' }, [html.component('benchmark', createBenchmark, {})]),
      ]
    ),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['What each benchmark measures']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8' }, [
      infoBox(
        'Mount',
        'Calls mountDOM on a fresh fragment of N div>span pairs. Measures the cost of creating real DOM nodes from a virtual tree for the first time.'
      ),
      infoBox(
        'Patch (text change)',
        "Mounts N nodes with text 'Before #N', then calls patchDOM with the same structure but 'After #N'. Measures reconciliation when only text content changes."
      ),
      infoBox(
        'Shuffle (keyed)',
        'Mounts N keyed nodes in order, then patches with the same nodes in a random order. arraysDiffSequence emits MOVE ops — no element is destroyed and remounted.'
      ),
      infoBox(
        'Destroy',
        'Mounts N nodes, then calls destroyDOM. Measures the cost of walking the tree, removing elements, and cleaning up event listeners.'
      ),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['Grade scale']),
    div({ class: 'flex flex-wrap gap-3' }, [
      gradeRow('S', '< 0.01 ms per node', 'var(--c-ok)'),
      gradeRow('A', '< 0.05 ms per node', 'var(--c-ok)'),
      gradeRow('B', '< 0.1 ms per node', 'var(--c-accent)'),
      gradeRow('C', '< 0.5 ms per node', 'var(--c-accent)'),
      gradeRow('D', '≥ 0.5 ms per node', 'var(--c-err)'),
    ]),
  ])

function infoBox(title: string, desc: string) {
  return div(
    {
      class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] p-4',
    },
    [
      div({ class: 'text-[12px] font-semibold text-[var(--c-accent)] mb-1.5' }, [title]),
      div({ class: 'text-[12px] text-[var(--c-dim)] leading-5' }, [desc]),
    ]
  )
}

function gradeRow(letter: string, desc: string, color: string) {
  return div(
    {
      class:
        'flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[var(--c-border)] bg-[var(--c-card)]',
    },
    [
      span({ class: 'text-[14px] font-bold w-5 text-center', style: { color } }, [letter]),
      span({ class: 'text-[12px] text-[var(--c-dim)]' }, [desc]),
    ]
  )
}
