import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { demoCard, fwCard, infoBox } from '../../components/example-helpers'
import { scheduleRender } from '../../utils/var'

const { div, h1, h2, p, span, button } = html

const COLS = 60
const ROWS = 40
const PX = 13

const PALETTE = [
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Sky', hex: '#0284c7' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Pink', hex: '#db2777' },
]

function createPaintGrid() {
  const cells = new Array<string>(COLS * ROWS).fill('')
  let color = PALETTE[0].hex
  let erasing = false
  let down = false

  const fromEvent = (e: MouseEvent, el: HTMLElement): number => {
    const r = el.getBoundingClientRect()
    const col = Math.floor((e.clientX - r.left) / PX)
    const row = Math.floor((e.clientY - r.top) / PX)
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return -1
    return row * COLS + col
  }

  const paint = (idx: number) => {
    if (idx < 0) return
    const next = erasing ? '' : color
    if (cells[idx] === next) return
    cells[idx] = next
    scheduleRender()
  }

  const clear = () => {
    cells.fill('')
    scheduleRender()
  }

  return () => {
    const filled = cells.reduce((n, c) => n + (c ? 1 : 0), 0)

    return div({}, [
      div({ class: 'flex flex-wrap items-center gap-1.5 mb-3' }, [
        ...PALETTE.map(({ hex }) =>
          div(
            {
              class: `w-6 h-6 rounded cursor-pointer transition-all ${color === hex && !erasing ? 'ring-2 ring-white ring-offset-1 ring-offset-black scale-110' : 'hover:scale-105'}`,
              style: { backgroundColor: hex },
              on: {
                click: () => {
                  color = hex
                  erasing = false
                  scheduleRender()
                },
              },
            },
            []
          )
        ),
        button(
          {
            class: `px-2.5 h-6 rounded text-[10px] font-bold cursor-pointer transition-all ${erasing ? 'bg-[var(--c-err)]/20 text-[var(--c-err)] ring-1 ring-[var(--c-err)]/40' : 'bg-[var(--c-bg2)] text-[var(--c-dim)] hover:text-[var(--c-text)]'}`,
            on: {
              click: () => {
                erasing = !erasing
                scheduleRender()
              },
            },
          },
          ['✕ Erase']
        ),
        div({ class: 'flex-1' }),
        span({ class: 'text-[11px] font-mono text-[var(--c-accent)]' }, [
          `${filled} / ${COLS * ROWS} painted`,
        ]),
        button(
          {
            class:
              'px-2.5 h-6 rounded text-[10px] font-bold bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-dim)] hover:text-[var(--c-err)] cursor-pointer',
            on: { click: clear },
          },
          ['Clear']
        ),
      ]),

      div(
        {
          class: 'rounded-xl border border-[var(--c-border)] overflow-auto',
          style: { background: '#090909' },
        },
        [
          div(
            {
              class: 'cursor-crosshair select-none',
              style: {
                display: 'grid',
                gridTemplateColumns: `repeat(${COLS}, ${PX}px)`,
                width: `${COLS * PX}px`,
                height: `${ROWS * PX}px`,
              },
              on: {
                mousedown: (e: Event) => {
                  down = true
                  paint(fromEvent(e as MouseEvent, (e as MouseEvent).currentTarget as HTMLElement))
                },
                mousemove: (e: Event) => {
                  if (!down) return
                  paint(fromEvent(e as MouseEvent, (e as MouseEvent).currentTarget as HTMLElement))
                },
                mouseup: () => {
                  down = false
                },
                mouseleave: () => {
                  down = false
                },
              },
            },
            [
              ...cells.map((c, i) =>
                div(
                  {
                    key: i,
                    style: {
                      width: `${PX}px`,
                      height: `${PX}px`,
                      backgroundColor: c || 'transparent',
                      borderRight: '1px solid rgba(255,255,255,0.025)',
                      borderBottom: '1px solid rgba(255,255,255,0.025)',
                    },
                  },
                  []
                )
              ),
            ]
          ),
        ]
      ),
    ])
  }
}

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Paint Grid']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7 max-w-xl' }, [
        '2,400 keyed cells managed by the virtual DOM. Click and drag to paint. Each mouse event patches exactly the changed cell — all 2,399 unchanged cells emit a NOOP from the keyed diff.',
      ]),
    ]),

    demoCard(`${COLS} × ${ROWS} keyed elements — click and drag to paint`, [
      html.component('paint-grid', createPaintGrid, {}),
    ]),

    div({ class: 'grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8' }, [
      infoBox(
        'Keyed reconciliation',
        `patchKeyedChildren builds a key→VNode map in O(n). Each cell has key: 0…${COLS * ROWS - 1}. Unchanged cells match their old VNode and skip DOM writes.`
      ),
      infoBox(
        'Style patching',
        'Each changed cell has backgroundColor updated via patchStyles — a single style assignment, no element destroy/remount.'
      ),
      infoBox(
        'Mouse delegation',
        `Three listeners on the container (mousedown, mousemove, mouseup) instead of ${COLS * ROWS} individual cell listeners. Coordinates → cell index computed in JS.`
      ),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-2' }, ['Why this example']),
    p({ class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-2xl' }, [
      'A paint grid is the ultimate test of a keyed list: 2,400 elements, each potentially changing on every mouse move, but only 1 actually changing per event. It answers the question: can the framework skip 2,399 nodes efficiently when only 1 needs updating? Naive VDOM walks the whole tree. Keyed matching skips unchanged nodes in O(1) per node.',
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['How other frameworks handle this']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      fwCard(
        'React (naïve)',
        '#61dafb',
        `function Grid({ cells }) {\n  return <div className="grid">\n    {cells.map((color, i) => (\n      <div key={i} style={{backgroundColor: color}} />\n    ))}\n  </div>;\n}\n// On every paint: 2400 React elements created,\n// 2399 reconciler diffs run.`,
        'Without React.memo on the cell component, a parent state change re-renders Grid, creates 2,400 new React element objects, runs the reconciler on all 2,400 children. Most are NOOP (nothing changed) but the work still happens. At 2,400 cells this is fast enough; at 10,000 it becomes noticeable.'
      ),
      fwCard(
        'React (optimised)',
        '#61dafb',
        `const Cell = React.memo(({ color }) => (\n  <div style={{backgroundColor: color}} />\n));\n// Now only cells where color changed re-render.\n// BUT: parent still creates 2400 JSX elements\n// to pass as props to memo-wrapped cells.`,
        "React.memo prevents the Cell component from re-rendering when its props didn't change. The reconciler still walks all 2,400 elements to check props — it just skips the render phase for unchanged ones. This is the correct optimisation but requires explicit wrapping of every cell. The framework below does this automatically via key matching."
      ),
      fwCard(
        'Vue',
        '#42b883',
        `<div class="grid">\n  <div\n    v-for="(color, i) in cells"\n    :key="i"\n    :style="{ backgroundColor: color }"\n  />\n</div>\n// Reactive: only cells whose data changed\n// get patched. Others are skipped by dep tracking.`,
        "Vue's reactivity system knows exactly which cells changed — no full tree walk needed. If cells is a reactive array and you set cells[i] = newColor, Vue schedules a targeted update for that index only. This is more automatic than key-based VDOM diffing and more surgical for sparse updates."
      ),
      fwCard(
        'This framework',
        'var(--c-accent)',
        `div({ style: { display: 'grid', ... } }, [\n  ...cells.map((c, i) =>\n    div({ key: i, style: { backgroundColor: c } }, [])\n  )\n])\n// patchKeyedChildren: O(n) Map lookup.\n// Only changed cells enter patchElement.`,
        "patchKeyedChildren builds a Map<key, oldVNode> in one pass, then iterates new children. For each key, it finds the matching old VNode and calls patchDOM. patchElement → patchStyles runs objectsDiff: if backgroundColor didn't change, the diff returns empty arrays and zero DOM writes happen. The cost is O(n) Map lookups, not O(n) DOM operations."
      ),
    ]),
  ])
