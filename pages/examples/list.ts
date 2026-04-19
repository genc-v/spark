import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { demoCard, fwCard, infoBox } from '../../components/example-helpers'
import { scheduleRender } from '../../utils/var'

const { div, h1, p, button, span, ul, li, h2 } = html

interface Item {
  id: number
  label: string
  color: string
}

const COLORS = ['violet', 'blue', 'emerald', 'amber', 'rose', 'sky', 'orange', 'pink']
const COLOR_CLASSES: Record<string, string> = {
  violet: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  rose: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  sky: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  orange: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  pink: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
}

function makeItem(id: number): Item {
  return {
    id,
    label: `Item #${String(id).padStart(4, '0')}`,
    color: COLORS[id % COLORS.length],
  }
}

function makeItems(n: number): Item[] {
  return Array.from({ length: n }, (_, i) => makeItem(i + 1))
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function createListDemo() {
  let items: Item[] = makeItems(100)
  let lastMs = 0
  let lastOp = ''

  const timed = (label: string, fn: () => void) => {
    const t0 = performance.now()
    fn()
    lastMs = performance.now() - t0
    lastOp = label
    scheduleRender()
  }

  const setCount = (n: number) =>
    timed(`Generate ${n}`, () => {
      items = makeItems(n)
    })
  const doShuffle = () =>
    timed('Shuffle', () => {
      items = shuffle(items)
    })
  const doReverse = () =>
    timed('Reverse', () => {
      items = [...items].reverse()
    })
  const doSort = () =>
    timed('Sort by ID', () => {
      items = [...items].sort((a, b) => a.id - b.id)
    })
  const doRemoveEvens = () =>
    timed('Remove evens', () => {
      items = items.filter((i) => i.id % 2 !== 0)
    })
  const doAddTen = () =>
    timed('Add 10', () => {
      const maxId = items.reduce((m, i) => Math.max(m, i.id), 0)
      items = [...items, ...Array.from({ length: 10 }, (_, k) => makeItem(maxId + k + 1))]
    })

  return () =>
    div({}, [
      div({ class: 'flex flex-wrap gap-2 mb-4' }, [
        ctrlBtn(`100`, () => setCount(100)),
        ctrlBtn(`500`, () => setCount(500)),
        ctrlBtn(`1000`, () => setCount(1000)),
        ctrlBtn(`2500`, () => setCount(2500)),
        ctrlBtn(`5000`, () => setCount(5000)),
      ]),
      div({ class: 'flex flex-wrap gap-2 mb-4' }, [
        ctrlBtn('Shuffle', doShuffle, 'accent'),
        ctrlBtn('Reverse', doReverse, 'accent'),
        ctrlBtn('Sort', doSort, 'accent'),
        ctrlBtn('Remove Evens', doRemoveEvens, 'warn'),
        ctrlBtn('+ Add 10', doAddTen, 'ok'),
      ]),

      lastMs > 0
        ? div(
            {
              class:
                'mb-4 px-4 py-2.5 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)] flex items-center justify-between',
            },
            [
              span({ class: 'text-xs font-mono text-[var(--c-dim)]' }, [lastOp]),
              span({ class: 'text-xs font-bold font-mono text-[var(--c-ok)]' }, [
                `${lastMs.toFixed(2)} ms`,
              ]),
              span({ class: 'text-xs text-[var(--c-dim)]' }, [`${items.length} items`]),
            ]
          )
        : null,

      div({ class: 'rounded-xl border border-[var(--c-border)] overflow-hidden' }, [
        div(
          {
            class:
              'px-4 py-2 bg-[var(--c-bg2)] border-b border-[var(--c-border)] text-[11px] font-bold uppercase tracking-widest text-[var(--c-dim)]',
          },
          [`${items.length} items`]
        ),
        div({ class: 'overflow-y-auto', style: { maxHeight: '400px' } }, [
          ul(
            { class: 'divide-y divide-[var(--c-border)] list-none pl-0 m-0' },
            items.map((item) =>
              li({ class: 'flex items-center gap-3 px-4 py-2.5' }, [
                span(
                  {
                    class: `text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border ${COLOR_CLASSES[item.color] ?? COLOR_CLASSES.violet}`,
                  },
                  [item.color]
                ),
                span({ class: 'text-[13px] font-mono text-[var(--c-text)]' }, [item.label]),
                span({ class: 'ml-auto text-[11px] text-[var(--c-dim)]' }, [`#${item.id}`]),
              ])
            )
          ),
        ]),
      ]),
    ])
}

function ctrlBtn(label: string, handler: () => void, variant = 'default') {
  const styles: Record<string, string> = {
    default:
      'bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-text)] hover:bg-[var(--c-bg3)]',
    accent:
      'bg-[var(--c-accent)]/10 border border-[var(--c-accent)]/30 text-[var(--c-accent)] hover:bg-[var(--c-accent)]/20',
    warn: 'bg-[var(--c-err)]/10 border border-[var(--c-err)]/20 text-[var(--c-err)] hover:bg-[var(--c-err)]/20',
    ok: 'bg-[var(--c-ok)]/10 border border-[var(--c-ok)]/20 text-[var(--c-ok)] hover:bg-[var(--c-ok)]/20',
  }
  return button(
    {
      class: `px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${styles[variant]}`,
      on: { click: handler },
    },
    [label]
  )
}

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Large List']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7 max-w-lg' }, [
        'Render and manipulate lists up to 5000 items. Each operation uses ',
        html.code(
          {
            class:
              'text-[var(--c-accent)] bg-[var(--c-accent)]/10 px-1.5 py-0.5 rounded font-mono text-[0.875em]',
          },
          ['arraysDiffSequence']
        ),
        ' to compute the minimum patch — no full redraws.',
      ]),
    ]),

    demoCard('interactive list — starts at 100 items', [
      html.component('list-demo', createListDemo, {}),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['What the diff algorithm does']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      infoBox(
        'Shuffle',
        'Every item is present in both old and new array. arraysDiffSequence emits MOVE ops — no elements are destroyed and remounted, just repositioned with insertBefore.'
      ),
      infoBox(
        'Reverse',
        'Similar to shuffle — all items exist in both arrays but at different positions. Produces n/2 MOVE ops approximately.'
      ),
      infoBox(
        'Remove Evens',
        'Half the items disappear. Produces n/2 REMOVE ops — destroyDOM is called for each, cleaning up listeners.'
      ),
      infoBox(
        'Add 10',
        '10 new items appended. Produces 10 ADD ops — mountDOM for each new item at the correct index.'
      ),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-2 mt-10' }, ['Why this example']),
    p({ class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-2xl' }, [
      'Large lists are where most VDOM frameworks show their real cost. Without an efficient diff algorithm, shuffling 500 items destroys 500 DOM nodes and mounts 500 new ones — every event listener wiped, every element re-measured by the browser. This example shows that MOVE ops make shuffles nearly free: the DOM nodes never leave the document.',
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['How other frameworks handle this']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      fwCard(
        'React',
        '#61dafb',
        `// key prop required for correct diffing\n<ul>\n  {items.map(item => (\n    <li key={item.id}>{item.label}</li>\n  ))}\n</ul>\n// Without key: index-based match, broken on shuffle.\n// With key: reconciler finds and reuses nodes.`,
        "React's reconciler uses keys to produce MOVE operations via insertBefore, similar to this framework. Without keys, deleting item[0] makes React think item[1] changed content, item[2] changed content — wrong. At 5000+ items React recommends react-window (virtualization) — only the visible rows are in the DOM at all, reducing reconciliation work to ~20 nodes."
      ),
      fwCard(
        'Vue',
        '#42b883',
        `<!-- v-for with :key enables move ops -->\n<ul>\n  <li v-for="item in items" :key="item.id">\n    {{ item.label }}\n  </li>\n</ul>\n\n<!-- vue-virtual-scroller for 10k+ items -->`,
        "Vue's keyed v-for produces the same ADD/REMOVE/MOVE ops. The template compiler generates a patching function that's slightly more efficient than a generic VDOM because it knows the structure at compile time. For very large lists Vue also recommends virtual scrolling — the framework doesn't handle it transparently."
      ),
      fwCard(
        'Angular',
        '#dd0031',
        `<!-- trackBy prevents full re-render -->\n<ul>\n  <li *ngFor="let item of items;\n    trackBy: trackById">\n    {{ item.label }}\n  </li>\n</ul>\ntrackById = (i: number, item: Item) => item.id;`,
        "Without trackBy, Angular destroys and recreates every DOM node when the array reference changes. With trackBy, Angular uses the return value to match old and new items — similar to keys in React/Vue. Virtual scrolling is provided via @angular/cdk's CdkVirtualScrollViewport."
      ),
      fwCard(
        'This framework',
        'var(--c-accent)',
        `ul({}, items.map(item =>\n  li({ key: item.id }, [item.label])\n))\n\n// arraysDiffSequence → MOVE ops:\n// parentEl.insertBefore(existingNode, anchor)\n// No destroyDOM, no mountDOM on shuffle.`,
        "arraysDiffSequence computes a minimal edit sequence. Shuffle produces n/2 MOVE ops on average — each is a single insertBefore on an existing DOM node. The node's event listeners, focus state, and scroll position all survive because the node never leaves the document. No virtualization needed up to ~5000 items at comfortable frame rates."
      ),
    ]),
  ])
