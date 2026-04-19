import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { demoCard, fwCard } from '../../components/example-helpers'
import { scheduleRender } from '../../utils/var'
import { CodeBlock } from '../../components/code-block'

const { div, h1, h2, p, button, span } = html

const SOURCE = `function createCounter() {
  let count = 0;

  return () =>
    div({ class: "flex flex-col items-center gap-6 py-8" }, [
      span({ class: "text-7xl font-black tabular-nums text-[var(--c-accent)]" }, [
        String(count),
      ]),
      div({ class: "flex gap-3" }, [
        btn("-", () => { count--; scheduleRender(); }),
        btn("Reset", () => { count = 0; scheduleRender(); }, "secondary"),
        btn("+", () => { count++; scheduleRender(); }),
      ]),
    ]);
}`

function btn(label: string, handler: () => void, variant = 'primary') {
  const styles: Record<string, string> = {
    primary: 'bg-[var(--c-accent)] text-white hover:opacity-90',
    secondary:
      'bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-text)] hover:bg-[var(--c-bg3)]',
  }
  return button(
    {
      class: `px-5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${styles[variant]}`,
      on: { click: handler },
    },
    [label]
  )
}

function createCounter() {
  let count = 0

  return () =>
    div({ class: 'flex flex-col items-center gap-6 py-10' }, [
      span({ class: 'text-8xl font-black tabular-nums text-[var(--c-accent)]' }, [String(count)]),
      div({ class: 'flex gap-3' }, [
        btn('−', () => {
          count--
          scheduleRender()
        }),
        btn(
          'Reset',
          () => {
            count = 0
            scheduleRender()
          },
          'secondary'
        ),
        btn('+', () => {
          count++
          scheduleRender()
        }),
      ]),
      p({ class: 'text-xs text-[var(--c-dim)] font-mono' }, [
        count > 0
          ? `+${count} above zero`
          : count < 0
            ? `${Math.abs(count)} below zero`
            : 'at zero',
      ]),
    ])
}

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Counter']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7' }, [
        'The minimal example. Local state in a closure, ',
        html.code(
          {
            class:
              'text-[var(--c-accent)] bg-[var(--c-accent)]/10 px-1.5 py-0.5 rounded font-mono text-[0.875em]',
          },
          ['scheduleRender()']
        ),
        ' to trigger re-renders.',
      ]),
    ]),

    demoCard('Counter Demo', [html.component('counter-demo', createCounter, {})]),

    h2({ class: 'text-[16px] font-semibold mb-3 mt-8' }, ['How it works']),
    p({ class: 'text-[14.5px] leading-7 text-[var(--c-text)] opacity-80 mb-4' }, [
      'The factory function runs once. `count` lives in the closure forever. Each button click mutates `count` and calls `scheduleRender()`, which queues a `requestAnimationFrame`. On the next frame, the render function re-runs with the new count value.',
    ]),

    CodeBlock(SOURCE, 'counter.ts'),

    div({ class: 'mt-8 grid grid-cols-3 gap-3' }, [
      statBox('Local State', 'closure variable', 'No reducers needed'),
      statBox('Re-render Trigger', 'scheduleRender()', 'Batched via RAF'),
      statBox('DOM Writes', '1 text node', 'Only .nodeValue changes'),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-2 mt-10' }, ['Why this example']),
    p({ class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-2xl' }, [
      'A counter is the smallest possible stateful UI. It forces every framework to show its hand: where does the number live, what triggers a re-render, and how much infrastructure is required for a single integer? The answer reveals the fundamental model of the framework — hooks, signals, reactive proxies, or plain closures.',
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['How other frameworks handle this']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      fwCard(
        'React',
        '#61dafb',
        `const [count, setCount] = useState(0);\n// useState lives inside React's fiber.\n// Rules of Hooks: only call at top level,\n// never inside conditions or loops.`,
        'State is opaque to JS — you hold a setter, not the value. Stale closure problem: event handlers capture the count at time-of-render, so reading count inside a callback can return a stale value unless you use the updater form setCount(c => c + 1). Requires Babel/SWC compiler for JSX.'
      ),
      fwCard(
        'Vue',
        '#42b883',
        `const count = ref(0);\n// ref() wraps value in a reactive Proxy.\n// Accessing .value triggers dependency tracking.\n// Template auto-subscribes to dependencies.`,
        'Reactive proxy intercepts get/set — the framework knows exactly which component depends on count. No stale closure issue. Requires template compiler or explicit .value access in setup(). Runtime includes the reactivity system (~30 KB).'
      ),
      fwCard(
        'Svelte',
        '#ff3e00',
        `let count = $state(0);\n// Compiled to direct DOM mutations.\n// $state rune is stripped at build time.\n// No virtual DOM, no runtime diffing.`,
        'Fastest possible output — the compiler produces imperative DOM writes: textNode.data = String(count). No runtime VDOM overhead. Trade-off: requires the Svelte compiler, output is not plain JS, debugging compiled output is harder.'
      ),
      fwCard(
        'This framework',
        'var(--c-accent)',
        `let count = 0;\n// Plain JS variable in a closure.\n// No wrappers, no proxies, no rules.\n// count++ then scheduleRender().`,
        "The variable is just a variable — readable and writable anywhere in the closure with no restrictions. scheduleRender() batches via requestAnimationFrame so rapid clicks don't cause double-renders. No compiler, no build step, no stale-closure traps. Trade-off: you must call scheduleRender() manually."
      ),
    ]),
  ])

function statBox(label: string, value: string, note: string) {
  return div(
    {
      class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] p-4',
    },
    [
      div(
        {
          class: 'text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)] mb-1',
        },
        [label]
      ),
      div(
        {
          class: 'text-[13px] font-semibold font-mono text-[var(--c-accent)] mb-0.5',
        },
        [value]
      ),
      div({ class: 'text-[11px] text-[var(--c-dim)]' }, [note]),
    ]
  )
}
