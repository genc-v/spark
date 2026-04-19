import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { demoCard, fwCard } from '../../components/example-helpers'
import { scheduleRender, createVar } from '../../utils/var'
import { CodeBlock } from '../../components/code-block'

const { div, h1, h2, p, button, span, input } = html

// ── Demo 1: Named key preserving state ────────────────────────────────────────

const SOURCE_NAMED_KEY = `function createCounter(label: string) {
  let count = 0;
  return () =>
    div({ class: "..." }, [
      span({}, [label]),
      span({ class: "text-3xl font-black text-[var(--c-accent)]" }, [String(count)]),
      div({}, [
        button({ on: { click: () => { count--; scheduleRender(); } } }, ["−"]),
        button({ on: { click: () => { count++; scheduleRender(); } } }, ["+"]),
      ]),
    ]);
}

// Named keys → state preserved regardless of rendering order:
html.component("counter-a", () => createCounter("Counter A"), {})
html.component("counter-b", () => createCounter("Counter B"), {})`

function createCounterPanel(label: string) {
  let count = 0
  return () =>
    div(
      {
        class:
          'flex flex-col items-center gap-2 p-5 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)]',
      },
      [
        span(
          {
            class: 'text-[11px] font-bold uppercase tracking-widest text-[var(--c-dim)]',
          },
          [label]
        ),
        span({ class: 'text-4xl font-black tabular-nums text-[var(--c-accent)]' }, [String(count)]),
        div({ class: 'flex gap-2' }, [
          btn('−', () => {
            count--
            scheduleRender()
          }),
          btn('+', () => {
            count++
            scheduleRender()
          }),
        ]),
      ]
    )
}

// ── Demo 2: createVar reactive variable ───────────────────────────────────────

const SOURCE_REACTIVE = `function createReactiveDemo() {
  const text = createVar("");          // reactive — setter calls scheduleRender()
  const charCount = () => text.value.length;

  return () =>
    div({}, [
      input({
        value: text.value,
        placeholder: "Type something...",
        on: { input: (e) => { text.value = (e.target as HTMLInputElement).value; } },
      }),
      span({}, [\`\${charCount()} characters\`]),
      text.value.length > 0
        ? span({}, [text.value.split("").reverse().join("")])
        : null,
    ]);
}`

function createReactiveDemo() {
  const text = createVar('')

  return () =>
    div({ class: 'flex flex-col gap-3' }, [
      input({
        class:
          'bg-[var(--c-bg)] border border-[var(--c-border)] rounded-xl px-4 py-3 text-sm text-[var(--c-text)] placeholder:text-[var(--c-dim)] outline-none focus:border-[var(--c-accent)] w-full',
        value: text.value,
        placeholder: 'Type something…',
        on: {
          input: (e: Event) => {
            text.value = (e.target as HTMLInputElement).value
          },
        },
      }),
      div({ class: 'flex gap-3 flex-wrap' }, [
        statPill('Characters', String(text.value.length)),
        statPill('Words', String(text.value.trim() ? text.value.trim().split(/\s+/).length : 0)),
        statPill('Reversed', text.value.split('').reverse().join('') || '—'),
      ]),
    ])
}

// ── Demo 3: Factory runs once ─────────────────────────────────────────────────

const SOURCE_FACTORY = `function createLifecycle() {
  const mountTime = new Date().toLocaleTimeString(); // captured ONCE in factory
  let renders = 0;

  return () => {
    renders++;  // increments every render
    return div({}, [
      span({}, [\`Mounted at: \${mountTime}\`]),  // never changes
      span({}, [\`Render #\${renders}\`]),         // increments
    ]);
  };
}`

function createLifecycle() {
  const mountTime = new Date().toLocaleTimeString()
  let renders = 0

  return () => {
    renders++
    return div({ class: 'flex flex-col gap-3' }, [
      div(
        {
          class:
            'flex items-center justify-between px-4 py-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)]',
        },
        [
          span({ class: 'text-xs text-[var(--c-dim)]' }, ['Factory ran at']),
          span({ class: 'text-xs font-mono text-[var(--c-text)]' }, [mountTime]),
        ]
      ),
      div(
        {
          class:
            'flex items-center justify-between px-4 py-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)]',
        },
        [
          span({ class: 'text-xs text-[var(--c-dim)]' }, ['Render count']),
          span({ class: 'text-xs font-bold font-mono text-[var(--c-accent)]' }, [String(renders)]),
        ]
      ),
      button(
        {
          class:
            'px-3 py-1.5 bg-[var(--c-bg3)] border border-[var(--c-border)] rounded-lg text-xs cursor-pointer hover:bg-[var(--c-bg2)] transition-colors text-[var(--c-dim)]',
          on: { click: () => scheduleRender() },
        },
        ['Force re-render']
      ),
    ])
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function btn(label: string, handler: () => void) {
  return button(
    {
      class:
        'w-9 h-9 rounded-lg bg-[var(--c-bg3)] border border-[var(--c-border)] text-[var(--c-text)] hover:bg-[var(--c-accent)]/10 hover:text-[var(--c-accent)] hover:border-[var(--c-accent)]/30 transition-all cursor-pointer font-semibold text-sm',
      on: { click: handler },
    },
    [label]
  )
}

function statPill(label: string, value: string) {
  return div(
    {
      class:
        'flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--c-border)] bg-[var(--c-bg2)]',
    },
    [
      span({ class: 'text-[11px] text-[var(--c-dim)]' }, [label + ':']),
      span({ class: 'text-[11px] font-mono font-semibold text-[var(--c-accent)]' }, [value || '—']),
    ]
  )
}

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Components']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7' }, [
        'Factory functions, reactive variables, and named keys. Three demos showing how the component system works.',
      ]),
    ]),

    demoCard(
      'Named Keys',
      'Both counters share the same factory but have different named keys — their state is independent and stable across re-renders.',
      [
        div({ class: 'grid grid-cols-2 gap-4' }, [
          html.component('counter-a', () => createCounterPanel('Counter A'), {}),
          html.component('counter-b', () => createCounterPanel('Counter B'), {}),
        ]),
      ]
    ),
    CodeBlock(SOURCE_NAMED_KEY, 'named keys'),

    demoCard(
      'Reactive Variable (createVar)',
      'Writing to text.value automatically calls scheduleRender() — no manual trigger needed.',
      [html.component('reactive-demo', createReactiveDemo, {})]
    ),
    CodeBlock(SOURCE_REACTIVE, 'reactive variable'),

    demoCard(
      'Factory Runs Once',
      "mountTime is captured in the factory body — it never changes. renders increments on every render call. Click 'Force re-render' to see the difference.",
      [html.component('lifecycle-demo', createLifecycle, {})]
    ),
    CodeBlock(SOURCE_FACTORY, 'factory lifecycle'),

    h2({ class: 'text-[16px] font-semibold mb-2 mt-10' }, ['Why this example']),
    p({ class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-2xl' }, [
      'Components are where frameworks diverge most sharply. The question is: where does local state live, what runs once vs. what runs every render, and how do you give a component a stable identity? This example shows all three answers. Factory-once / render-many is a fundamentally different model than hooks, and understanding the difference makes the rest of the framework click.',
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['How other frameworks handle this']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      fwCard(
        'React',
        '#61dafb',
        `function Counter() {\n  const [count, setCount] = useState(0);\n  // Entire function body re-runs every render.\n  // useState is magic: the value persists\n  // across calls via React's fiber tree.\n}`,
        "React functions run top-to-bottom on every render — your 'setup' code and your 'render' code are the same function. useState preserves the value between calls by storing it in a fiber node keyed by call order. This is why Hooks have rules: call order must be stable so React knows which fiber slot belongs to which useState call."
      ),
      fwCard(
        'Vue',
        '#42b883',
        `// Composition API\nconst MyComp = defineComponent({\n  setup() {\n    const count = ref(0); // runs ONCE\n    return () => h('button', {  // render fn\n      onClick: () => count.value++\n    }, count.value);\n  }\n});`,
        "Vue's setup() runs once — it's exactly the factory pattern. The returned render function (or template) is called every update. ref() and reactive() wrap values in a dependency-tracking Proxy so Vue can surgically re-render only affected components without a scheduleRender() call."
      ),
      fwCard(
        'Solid.js',
        '#2c4f7c',
        `function Counter() {\n  // createSignal runs once (setup).\n  const [count, setCount] = createSignal(0);\n  // JSX here is compiled to a render fn —\n  // only the parts that read count() update.\n  return <button onClick={() => setCount(c=>c+1)}>{count()}</button>;\n}`,
        'Solid looks like React but works like Vue signals. createSignal runs once; the JSX compiles to fine-grained DOM update functions, not a VDOM tree. Accessing count() inside JSX subscribes that specific DOM node to the signal. No reconciliation overhead — updates go directly to the DOM node.'
      ),
      fwCard(
        'This framework',
        'var(--c-accent)',
        `function createCounter() {\n  let count = 0;  // runs ONCE (factory)\n\n  return () =>     // runs every render\n    button({ on: { click: () => {\n      count++; scheduleRender();\n    }}}, [String(count)]);\n}`,
        'The factory/render split is explicit and natural. Everything before the return runs once: timers, subscriptions, derived state. The returned function is called every render. There are no rules about where you can declare variables, and reading count inside the render function always returns the current value — no stale closure because the closure itself is what persists.'
      ),
    ]),
  ])
