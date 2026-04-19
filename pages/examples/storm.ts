import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { demoCard, fwCard, infoBox } from '../../components/example-helpers'
import { scheduleRender } from '../../utils/var'

const { div, h1, h2, p, span, button } = html

const TOTAL = 1024
const COLS = 32

type Mode = 'idle' | 'calm' | 'storm' | 'blizzard'

const MODE_CONFIG: Record<
  Exclude<Mode, 'idle'>,
  { label: string; per: number; interval: number }
> = {
  calm: { label: 'Calm', per: 16, interval: 100 },
  storm: { label: 'Storm', per: 128, interval: 16 },
  blizzard: { label: 'Blizzard', per: TOTAL, interval: 16 },
}

function createStorm() {
  const values = new Uint16Array(TOTAL)
  const changed = new Uint8Array(TOTAL) // 1 = just changed this frame
  let mode: Mode = 'idle'
  let timerId = 0
  let totalUpdates = 0
  let rendersCount = 0
  let lastRender = performance.now()
  let rps = 0
  let rpsFrames = 0
  let rpsStart = performance.now()

  const runTick = (per: number) => {
    changed.fill(0)
    const indices = new Set<number>()
    while (indices.size < per) indices.add(Math.floor(Math.random() * TOTAL))
    for (const i of indices) {
      values[i] = (values[i] + 1 + Math.floor(Math.random() * 9)) & 0xffff
      changed[i] = 1
    }
    totalUpdates += per
    rpsFrames++
    const now = performance.now()
    if (now - rpsStart >= 500) {
      rps = Math.round(rpsFrames / ((now - rpsStart) / 1000))
      rpsFrames = 0
      rpsStart = now
    }
    scheduleRender()
  }

  const startMode = (m: Exclude<Mode, 'idle'>) => {
    clearInterval(timerId)
    mode = m
    const { per, interval } = MODE_CONFIG[m]
    timerId = setInterval(() => runTick(per), interval) as unknown as number
    scheduleRender()
  }

  const idle = () => {
    clearInterval(timerId)
    mode = 'idle'
    scheduleRender()
  }

  const reset = () => {
    idle()
    values.fill(0)
    changed.fill(0)
    totalUpdates = 0
    rps = 0
    scheduleRender()
  }

  return () => {
    rendersCount++
    const now = performance.now()
    const sinceLastRender = now - lastRender
    lastRender = now

    return div({}, [
      div({ class: 'flex flex-wrap gap-2 mb-4' }, [
        modeBtn('■ Stop', idle, mode === 'idle'),
        modeBtn('~ Calm', () => startMode('calm'), mode === 'calm'),
        modeBtn('⚡ Storm', () => startMode('storm'), mode === 'storm'),
        modeBtn('❄ Blizzard', () => startMode('blizzard'), mode === 'blizzard'),
        div({ class: 'flex-1' }),
        button(
          {
            class:
              'px-2.5 py-1 rounded text-[10px] font-bold bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-dim)] hover:text-[var(--c-err)] cursor-pointer',
            on: { click: reset },
          },
          ['Reset']
        ),
      ]),

      div({ class: 'flex flex-wrap gap-3 mb-4 text-[11px] font-mono' }, [
        statPill(
          'Mode',
          mode === 'idle' ? 'idle' : MODE_CONFIG[mode as Exclude<Mode, 'idle'>].label
        ),
        statPill('Cells', String(TOTAL)),
        statPill('Updated', totalUpdates.toLocaleString()),
        statPill('Renders', rendersCount.toLocaleString()),
        statPill('Renders/s', mode !== 'idle' ? String(rps) : '—'),
        statPill('Frame Δ', `${sinceLastRender.toFixed(1)}ms`),
        mode !== 'idle'
          ? statPill('Per tick', String(MODE_CONFIG[mode as Exclude<Mode, 'idle'>].per))
          : null,
      ]),

      div(
        {
          style: {
            display: 'grid',
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            gap: '2px',
          },
        },
        [
          ...Array.from({ length: TOTAL }, (_, i) =>
            div(
              {
                key: i,
                class:
                  'flex items-center justify-center rounded text-[9px] font-mono tabular-nums transition-colors',
                style: {
                  height: '22px',
                  backgroundColor: changed[i]
                    ? `hsl(${(values[i] * 37) % 360}, 60%, 25%)`
                    : 'var(--c-bg2)',
                  color: changed[i] ? '#fff' : 'var(--c-dim)',
                  border: changed[i] ? '1px solid rgba(255,255,255,0.15)' : '1px solid transparent',
                },
              },
              [String(values[i] % 1000).padStart(3, '0')]
            )
          ),
        ]
      ),
    ])
  }
}

function modeBtn(label: string, handler: () => void, active: boolean) {
  return button(
    {
      class: `px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
        active
          ? 'bg-[var(--c-accent)]/20 border border-[var(--c-accent)]/40 text-[var(--c-accent)]'
          : 'bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-text)] hover:bg-[var(--c-bg3)]'
      }`,
      on: { click: handler },
    },
    [label]
  )
}

function statPill(label: string, value: string) {
  return div(
    {
      class:
        'flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--c-border)] bg-[var(--c-bg2)]',
    },
    [
      span({ class: 'text-[var(--c-dim)]' }, [label + ':']),
      span({ class: 'text-[var(--c-accent)] font-semibold' }, [value]),
    ]
  )
}

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Cell Storm']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7 max-w-xl' }, [
        '1,024 keyed cells updated at up to 64,000 changes/sec in Blizzard mode. Measures the maximum throughput of patchKeyedChildren — matching, style patching, and text node writes.',
      ]),
    ]),

    demoCard(`${TOTAL} keyed cells — pick a mode`, [html.component('storm-demo', createStorm, {})]),

    div({ class: 'grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8' }, [
      infoBox(
        'Calm',
        `16 random cells update every 100ms (~160 updates/sec). patchKeyedChildren matches all 1,024 keys; only the 16 changed cells trigger patchStyles + text nodeValue writes.`
      ),
      infoBox(
        'Storm',
        `128 cells every 16ms (~8,000 updates/sec). Demonstrates that the 1,024-key lookup is O(n) per render — the Map-based key index keeps matching cheap.`
      ),
      infoBox(
        'Blizzard',
        `All 1,024 cells every 16ms (~64,000 updates/sec). Every cell gets a patchStyles call + 1 text nodeValue write each frame. This is the maximum throughput of the patch pipeline.`
      ),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-2' }, ['Why this example']),
    p({ class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-2xl' }, [
      "The storm measures raw DOM patch throughput — not synthetic benchmarks, but real framework code under realistic load. Financial dashboards, live log viewers, and real-time monitoring UIs all face this pattern: a large flat list where many cells update every frame. The question is whether the reconciliation overhead per cell is low enough that the browser's paint budget, not the framework, is the bottleneck.",
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['How other frameworks handle this']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      fwCard(
        'React 18',
        '#61dafb',
        `// React 18 automatic batching:\n// Multiple setState calls in a setTimeout/fetch\n// are now batched into 1 render (was 1 each in 17).\nsetInterval(() => {\n  for (const i of changed) {\n    setValues(prev => { prev[i]++; return [...prev]; });\n  }\n}, 16);\n// Still: 1024 new array elements created per render.`,
        "React 18's automatic batching helps — all setState calls inside setInterval now merge into one render (previously only event handlers batched). But every render still creates 1,024 new React element objects and walks the reconciler over 1,024 children. React.memo on each cell prevents re-rendering unchanged cells, but the element creation overhead remains. At Blizzard speed (all 1,024 changing), memo provides zero benefit."
      ),
      fwCard(
        'Vue',
        '#42b883',
        `const values = reactive(new Array(1024).fill(0));\n\nsetInterval(() => {\n  for (const i of changed) {\n    values[i]++; // reactive Proxy intercepts\n  }\n}, 16);\n// Vue batches all reactive mutations\n// into 1 microtask flush.`,
        "Vue's reactivity shines at sparse updates (Calm mode): the Proxy knows exactly which indices changed and only updates those DOM nodes. For Blizzard mode where all cells change, Vue and this framework do similar work — both walk all 1,024 cells. Vue has an advantage in that it doesn't need to diff a VDOM tree; the reactive system directly schedules DOM updates per cell."
      ),
      fwCard(
        'Svelte',
        '#ff3e00',
        `let values = Array(1024).fill(0);\n\nsetInterval(() => {\n  for (const i of changed) {\n    values[i]++;\n  }\n  values = values; // trigger reactivity\n}, 16);\n// Compiled output directly sets .data on\n// the text node — no VDOM diff at all.`,
        "Svelte compiles {#each values as v, i (i)} into imperative code that patches each text node directly. For sparse updates it's the fastest: Svelte generates a keyed each-block that targets only changed indices. For full-blizzard updates the compiled code still iterates all 1,024 cells, but each operation is a direct DOM write rather than a VDOM comparison."
      ),
      fwCard(
        'This framework',
        'var(--c-accent)',
        `// setInterval calls scheduleRender().\n// RAF batching: no matter how many setInterval\n// ticks fire before the next frame, only\n// 1 patchDOM call happens per animation frame.\n//\n// patchKeyedChildren per render:\n//   1 Map build (O(n))\n//   1 patchDOM per child\n//     → patchStyles → objectsDiff\n//     → 1 style write if changed, 0 if not`,
        'scheduleRender() is idempotent — calling it 100 times before the next RAF fires still produces exactly 1 render. patchKeyedChildren uses a Map for O(1) key lookup per child. In Calm mode, only 16 cells enter patchStyles with actual changes; the other 1,008 exit objectsDiff with empty arrays. In Blizzard, all 1,024 cells produce a style write and a text nodeValue write — the framework is at its throughput ceiling, but so is every other framework.'
      ),
    ]),
  ])
