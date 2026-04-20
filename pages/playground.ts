import { html } from '../src/index'
import type { State } from '../interfaces'
import type { Emit } from '../src/index'
import { PageLayout } from '../layouts'
import { scheduleRender } from '../utils/var'

const { div, h1, p, button, span } = html

const INJECTED_TAGS = [
  'div',
  'span',
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'button',
  'input',
  'label',
  'select',
  'option',
  'a',
  'section',
  'pre',
  'code',
  'strong',
  'em',
  'table',
  'tr',
  'td',
  'th',
  'thead',
  'tbody',
] as const

const PRESETS = {
  counter: {
    label: 'Counter',
    code: `let count = 0;

return () => div({ class: 'flex flex-col items-center gap-6 p-8' }, [
  span({ class: 'text-8xl font-mono font-bold text-[var(--c-accent)] leading-none' }, [
    String(count)
  ]),
  div({ class: 'flex gap-3' }, [
    button({
      class: 'px-6 py-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)] text-[var(--c-text)] text-xl cursor-pointer hover:border-[var(--c-accent)] transition-all',
      on: { click: () => { count--; render(); } }
    }, ['−']),
    button({
      class: 'px-6 py-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)] text-[var(--c-dim)] cursor-pointer hover:text-[var(--c-text)] transition-all text-sm',
      on: { click: () => { count = 0; render(); } }
    }, ['Reset']),
    button({
      class: 'px-6 py-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)] text-[var(--c-text)] text-xl cursor-pointer hover:border-[var(--c-accent)] transition-all',
      on: { click: () => { count++; render(); } }
    }, ['+']),
  ]),
]);`,
  },
  hello: {
    label: 'Hello World',
    code: `let name = 'World';

return () => div({ class: 'flex flex-col gap-4 p-6 max-w-sm mx-auto' }, [
  h2({ class: 'text-2xl font-bold text-[var(--c-accent)]' }, [\`Hello, \${name}!\`]),
  p({ class: 'text-sm text-[var(--c-dim)]' }, [
    'Type below to update the greeting in real time.'
  ]),
  div({ class: 'flex gap-2' }, [
    input({
      class: 'flex-1 bg-[var(--c-bg2)] border border-[var(--c-border)] rounded-xl px-4 py-2 text-sm text-[var(--c-text)] outline-none focus:border-[var(--c-accent)]',
      value: name,
      placeholder: 'Enter a name…',
      on: { input: (e) => { name = e.target.value; render(); } }
    }),
    button({
      class: 'px-3 py-2 bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-dim)] rounded-xl text-sm cursor-pointer hover:text-[var(--c-text)] transition-all',
      on: { click: () => { name = 'World'; render(); } }
    }, ['Reset']),
  ]),
]);`,
  },
  todo: {
    label: 'Todo List',
    code: `let todos = [
  { id: 1, text: 'Learn Spark', done: true },
  { id: 2, text: 'Build something cool', done: false },
];
let draft = '';
let nextId = 3;

const add = () => {
  if (!draft.trim()) return;
  todos = [...todos, { id: nextId++, text: draft.trim(), done: false }];
  draft = '';
  render();
};

return () => div({ class: 'max-w-sm mx-auto p-4 flex flex-col gap-3' }, [
  div({ class: 'flex gap-2' }, [
    input({
      class: 'flex-1 bg-[var(--c-bg2)] border border-[var(--c-border)] rounded-xl px-3 py-2 text-sm text-[var(--c-text)] outline-none focus:border-[var(--c-accent)]',
      value: draft,
      placeholder: 'Add a task…',
      on: {
        input: (e) => { draft = e.target.value; render(); },
        keydown: (e) => { if (e.key === 'Enter') add(); },
      },
    }),
    button({
      class: 'px-3 py-2 bg-[var(--c-accent)] text-white rounded-xl text-sm font-semibold cursor-pointer hover:opacity-90 transition-opacity',
      on: { click: add },
    }, ['Add']),
  ]),
  ...todos.map(t => div({
    class: 'flex items-center gap-2 rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] px-3 py-2',
  }, [
    button({
      class: \`w-5 h-5 rounded-full border-2 flex items-center justify-center text-xs cursor-pointer shrink-0 transition-all \${t.done ? 'bg-[var(--c-ok)] border-[var(--c-ok)] text-white' : 'border-[var(--c-border)] hover:border-[var(--c-accent)]'}\`,
      on: { click: () => { todos = todos.map(x => x.id === t.id ? { ...x, done: !x.done } : x); render(); } },
    }, [t.done ? '✓' : '']),
    span({ class: \`flex-1 text-sm \${t.done ? 'line-through text-[var(--c-dim)]' : 'text-[var(--c-text)]'}\` }, [t.text]),
    button({
      class: 'text-[var(--c-dim)] hover:text-[var(--c-err)] cursor-pointer text-lg leading-none transition-colors',
      on: { click: () => { todos = todos.filter(x => x.id !== t.id); render(); } },
    }, ['×']),
  ])),
  span({ class: 'text-xs text-[var(--c-dim)] text-right' }, [
    \`\${todos.filter(t => !t.done).length} remaining\`,
  ]),
]);`,
  },
  stopwatch: {
    label: 'Stopwatch',
    code: `let ms = 0;
let running = false;
let interval = null;

const toggle = () => {
  running = !running;
  if (running) {
    interval = setInterval(() => { ms += 10; render(); }, 10);
  } else {
    clearInterval(interval);
  }
  render();
};

const reset = () => {
  clearInterval(interval);
  running = false;
  ms = 0;
  render();
};

const fmt = (n) => {
  const m = String(Math.floor(n / 60000)).padStart(2, '0');
  const s = String(Math.floor((n % 60000) / 1000)).padStart(2, '0');
  const c = String(Math.floor((n % 1000) / 10)).padStart(2, '0');
  return \`\${m}:\${s}.\${c}\`;
};

return () => div({ class: 'flex flex-col items-center gap-6 p-8' }, [
  span({
    class: 'text-6xl font-mono font-bold text-[var(--c-text)] tabular-nums',
  }, [fmt(ms)]),
  div({ class: 'flex gap-3' }, [
    button({
      class: \`px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer transition-all border \${running ? 'border-[var(--c-err)]/40 text-[var(--c-err)] bg-[var(--c-err)]/10' : 'border-[var(--c-ok)]/40 text-[var(--c-ok)] bg-[var(--c-ok)]/10'}\`,
      on: { click: toggle },
    }, [running ? 'Pause' : 'Start']),
    button({
      class: 'px-6 py-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg2)] text-[var(--c-dim)] text-sm cursor-pointer hover:text-[var(--c-text)] transition-all',
      on: { click: reset },
    }, ['Reset']),
  ]),
]);`,
  },
  colorpicker: {
    label: 'Color Mixer',
    code: `let r = 139, g = 92, b = 246;

const slider = (label, val, setter) => div({ class: 'flex flex-col gap-1' }, [
  div({ class: 'flex justify-between text-xs text-[var(--c-dim)]' }, [
    span({}, [label]),
    span({ class: 'font-mono' }, [String(val)]),
  ]),
  input({
    type: 'range', min: '0', max: '255', value: String(val),
    class: 'w-full cursor-pointer',
    on: { input: (e) => { setter(Number(e.target.value)); render(); } },
  }),
]);

return () => {
  const hex = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  const rgb = \`rgb(\${r}, \${g}, \${b})\`;
  return div({ class: 'max-w-xs mx-auto p-6 flex flex-col gap-5' }, [
    div({ class: 'h-28 rounded-2xl border border-[var(--c-border)] transition-all', style: { backgroundColor: rgb } }, []),
    div({ class: 'flex flex-col gap-3' }, [
      slider('Red', r, (v) => { r = v; }),
      slider('Green', g, (v) => { g = v; }),
      slider('Blue', b, (v) => { b = v; }),
    ]),
    div({ class: 'flex gap-2' }, [
      span({ class: 'flex-1 text-center font-mono text-sm bg-[var(--c-bg2)] border border-[var(--c-border)] rounded-xl py-2 text-[var(--c-text)]' }, [hex]),
      span({ class: 'flex-1 text-center font-mono text-sm bg-[var(--c-bg2)] border border-[var(--c-border)] rounded-xl py-2 text-[var(--c-dim)]' }, [rgb]),
    ]),
  ]);
};`,
  },
} as const

type PresetKey = keyof typeof PRESETS

const SPLIT_ID = 'pg-split'

function createPlayground() {
  let code: string = PRESETS.counter.code
  let activePreset: PresetKey = 'counter'
  let activeRunId = 0
  let userRenderFn: (() => unknown) | null = null
  let errorMsg: string | null = null
  let autoRun = true
  let splitPercent = 50 // clamped 20–80
  let expanded = false
  let formatting = false

  // ── Eval ──

  const run = (src: string) => {
    const runId = ++activeRunId
    // Each run gets its own revocable render() — stale setIntervals from a previous
    // run can't trigger re-renders after the user switches presets or re-runs.
    const render = () => {
      if (runId === activeRunId) scheduleRender()
    }
    try {
      const tagValues = INJECTED_TAGS.map((t) => (html as any)[t])
      const fn = new Function('html', ...INJECTED_TAGS, 'render', src)
      const result = fn(html, ...tagValues, render)
      if (typeof result !== 'function') {
        throw new Error('Your code must return a function — e.g. return () => div({}, [...])')
      }
      userRenderFn = result
      errorMsg = null
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : String(e)
      userRenderFn = null
    }
    scheduleRender()
  }

  const loadPreset = (key: PresetKey) => {
    activePreset = key
    code = PRESETS[key].code
    run(code)
  }

  // ── Prettier format ──

  const formatCode = async () => {
    formatting = true
    scheduleRender()
    try {
      const [{ format }, babel, estree] = await Promise.all([
        import('prettier/standalone'),
        import('prettier/plugins/babel'),
        import('prettier/plugins/estree'),
      ])
      const result = await format(code, {
        parser: 'babel',
        plugins: [babel, estree],
        semi: false,
        singleQuote: true,
        printWidth: 80,
        trailingComma: 'es5',
      } as any)
      code = result.trim()
    } catch {
      // silently ignore — formatter unavailable or parse error
    }
    formatting = false
    scheduleRender()
  }

  // ── Drag-to-resize ──

  const startDrag = (e: Event) => {
    const me = e as MouseEvent
    me.preventDefault()
    const container = document.getElementById(SPLIT_ID)
    if (!container) return

    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    const move = (me: MouseEvent) => {
      const rect = container.getBoundingClientRect()
      splitPercent = Math.min(80, Math.max(20, ((me.clientX - rect.left) / rect.width) * 100))
      scheduleRender()
    }

    const stop = () => {
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', stop)
    }

    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', stop)
  }

  window.addEventListener('resize', () => scheduleRender(), { passive: true })

  run(code)

  // ── Render ──

  return () => {
    const isWide = window.innerWidth >= 1024

    // Preview content
    let previewContent: unknown
    if (errorMsg) {
      previewContent = div(
        {
          class:
            'p-5 text-[var(--c-err)] text-[13px] font-mono leading-6 whitespace-pre-wrap break-all',
        },
        [
          span(
            { class: 'font-bold block mb-1.5 text-[11px] uppercase tracking-widest opacity-60' },
            ['Error']
          ),
          errorMsg,
        ]
      )
    } else if (userRenderFn) {
      try {
        previewContent = div({ class: 'p-4' }, [userRenderFn() as any])
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        previewContent = div({ class: 'p-5 text-[var(--c-err)] text-[13px] font-mono' }, [
          'Runtime error: ' + msg,
        ])
      }
    } else {
      previewContent = div({ class: 'p-8 text-[var(--c-dim)] text-sm text-center' }, [
        'Click Run to see your component',
      ])
    }

    // ── Toolbar ──
    const toolbar = div({ class: 'flex flex-wrap items-center gap-2 shrink-0' }, [
      span(
        {
          class:
            'text-[11px] font-bold uppercase tracking-widest text-[var(--c-dim)] self-center mr-1',
        },
        ['Examples:']
      ),
      ...(Object.keys(PRESETS) as PresetKey[]).map((key) =>
        button(
          {
            class: `px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-all ${
              activePreset === key
                ? 'border-[var(--c-accent)] text-[var(--c-accent)] bg-[var(--c-accent)]/10'
                : 'border-[var(--c-border)] text-[var(--c-dim)] hover:border-[var(--c-accent)] hover:text-[var(--c-text)]'
            }`,
            on: { click: () => loadPreset(key) },
          },
          [PRESETS[key].label]
        )
      ),
      // Right-side actions
      div({ class: 'flex-1' }, []),
      button(
        {
          class: `px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-all ${
            formatting
              ? 'border-[var(--c-border)] text-[var(--c-dim)] opacity-40 cursor-wait'
              : 'border-[var(--c-border)] text-[var(--c-dim)] hover:border-[var(--c-accent)] hover:text-[var(--c-text)]'
          }`,
          on: {
            click: () => {
              if (!formatting) void formatCode()
            },
          },
        },
        [formatting ? '…' : '✦ Format']
      ),
      button(
        {
          class:
            'px-3 py-1.5 rounded-lg border border-[var(--c-border)] text-[var(--c-dim)] text-[12px] font-medium cursor-pointer hover:border-[var(--c-accent)] hover:text-[var(--c-text)] transition-all',
          on: {
            click: () => {
              expanded = !expanded
              scheduleRender()
            },
          },
        },
        [expanded ? '⊠ Exit fullscreen' : '⊡ Expand']
      ),
    ])

    // ── Editor toolbar strip ──
    const editorStrip = div(
      {
        class:
          'flex items-center justify-between px-4 py-2.5 border-b border-[var(--c-border)] bg-[var(--c-bg2)] shrink-0',
      },
      [
        div({ class: 'flex items-center gap-2' }, [
          span({ class: 'w-2 h-2 rounded-full bg-[var(--c-err)]/60' }, []),
          span({ class: 'w-2 h-2 rounded-full bg-[var(--c-warn)]/60' }, []),
          span({ class: 'w-2 h-2 rounded-full bg-[var(--c-ok)]/60' }, []),
          span({ class: 'ml-2 text-[11px] text-[var(--c-dim)] font-mono' }, ['component.js']),
        ]),
        div({ class: 'flex items-center gap-2' }, [
          button(
            {
              class: `px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                autoRun
                  ? 'border-[var(--c-ok)]/40 text-[var(--c-ok)] bg-[var(--c-ok)]/10'
                  : 'border-[var(--c-border)] text-[var(--c-dim)] hover:border-[var(--c-accent)]'
              }`,
              on: {
                click: () => {
                  autoRun = !autoRun
                  scheduleRender()
                },
              },
            },
            [autoRun ? 'Auto' : 'Manual']
          ),
          button(
            {
              class:
                'px-3 py-1 rounded-lg bg-[var(--c-accent)] text-white text-[11px] font-semibold cursor-pointer hover:opacity-90 transition-opacity',
              on: { click: () => run(code) },
            },
            ['▶ Run']
          ),
        ]),
      ]
    )

    // ── Preview header strip ──
    const previewStrip = div(
      {
        class:
          'px-4 py-2.5 border-b border-[var(--c-border)] bg-[var(--c-bg2)] flex items-center gap-2 shrink-0',
      },
      [
        span(
          {
            class: 'w-2 h-2 rounded-full animate-pulse',
            style: {
              backgroundColor: errorMsg ? 'var(--c-err)' : 'var(--c-ok)',
              boxShadow: `0 0 6px ${errorMsg ? 'var(--c-err)' : 'var(--c-ok)'}`,
            },
          },
          []
        ),
        span(
          {
            class: `text-[11px] font-bold uppercase tracking-widest ${errorMsg ? 'text-[var(--c-err)]' : 'text-[var(--c-ok)]'}`,
          },
          [errorMsg ? 'Error' : 'Live Preview']
        ),
      ]
    )

    // ── Textarea ──
    const textarea = (html as any).textarea({
      class:
        'bg-[var(--c-bg)] text-[var(--c-text)] font-mono text-[13px] leading-6 p-4 outline-none border-0 w-full resize-none',
      value: code,
      spellcheck: 'false',
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'off',
      style: expanded
        ? { flex: '1', minHeight: '0', tabSize: '2' }
        : { minHeight: '360px', tabSize: '2' },
      on: {
        input: (e: Event) => {
          code = (e.target as HTMLTextAreaElement).value
          if (autoRun) run(code)
          else scheduleRender()
        },
        keydown: (e: Event) => {
          const ke = e as KeyboardEvent
          if (ke.key === 'Tab') {
            ke.preventDefault()
            const ta = ke.target as HTMLTextAreaElement
            const start = ta.selectionStart
            const end = ta.selectionEnd
            ta.value = ta.value.slice(0, start) + '  ' + ta.value.slice(end)
            ta.selectionStart = ta.selectionEnd = start + 2
            code = ta.value
            if (autoRun) run(code)
          }
        },
      },
    })

    // ── Split pane ──
    const editorPane = div(
      {
        class: 'flex flex-col overflow-hidden',
        style: isWide
          ? { width: `${splitPercent}%`, flexShrink: '0', height: '100%' }
          : { width: '100%' },
      },
      [editorStrip, textarea]
    )

    const dragHandle = div(
      {
        class:
          'shrink-0 bg-[var(--c-border)]/40 hover:bg-[var(--c-accent)]/60 cursor-col-resize transition-colors select-none',
        style: { width: '5px', height: '100%' },
        on: { mousedown: startDrag },
      },
      []
    )

    const previewPane = div(
      {
        class:
          'flex flex-col overflow-hidden border-t border-[var(--c-border)] lg:border-t-0 lg:border-l',
        style: isWide ? { flex: '1', minWidth: '0', height: '100%' } : { width: '100%' },
      },
      [
        previewStrip,
        div(
          {
            class: 'overflow-auto',
            style: expanded ? { flex: '1', minHeight: '0' } : { minHeight: '360px' },
          },
          [previewContent as any]
        ),
      ]
    )

    const splitPane = div(
      {
        id: SPLIT_ID,
        class: 'rounded-xl border border-[var(--c-border)] overflow-hidden',
        style: {
          display: 'flex',
          flexDirection: isWide ? 'row' : 'column',
          ...(expanded ? { flex: '1', minHeight: '0' } : {}),
        },
      },
      [editorPane, isWide ? dragHandle : null, previewPane]
    )

    // ── Hint (normal mode only) ──
    const hint = div(
      {
        class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] px-5 py-4',
      },
      [
        div({ class: 'text-[12px] font-semibold text-[var(--c-accent)] mb-2' }, [
          'How to write a component',
        ]),
        div(
          {
            class: 'font-mono text-[12px] text-[var(--c-dim)] leading-6 whitespace-pre',
          },
          [
            '// 1. Set up closure state\n' +
              'let count = 0;\n\n' +
              '// 2. Return a render function — call render() to re-render\n' +
              "return () => div({ class: 'p-4' }, [\n" +
              '  span({}, [String(count)]),\n' +
              "  button({ on: { click: () => { count++; render(); } } }, ['']),\n" +
              ']);\n\n' +
              '// All HTML tags are available: div, span, button, input, ul, li, ...',
          ]
        ),
      ]
    )

    // ── Expanded (fullscreen) layout ──
    if (expanded) {
      return div(
        {
          class: 'fixed inset-0 z-50 flex flex-col gap-3 p-4 bg-[var(--c-bg)]',
          style: { overflow: 'hidden' },
        },
        [toolbar, splitPane]
      )
    }

    // ── Normal layout (inside PageLayout) ──
    return div({ class: 'flex flex-col gap-6' }, [
      div({ class: 'mb-2' }, [
        h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Playground']),
        p({ class: 'text-[var(--c-dim)] text-[15px] leading-7 max-w-xl' }, [
          'Write a Spark component in JavaScript and see it live. ',
          span({ class: 'font-mono text-[var(--c-accent)] text-[13px]' }, ['render()']),
          ' triggers a re-render. Tab inserts two spaces.',
        ]),
      ]),
      toolbar,
      splitPane,
      hint,
    ])
  }
}

export default (_state: State, _emit: Emit) =>
  PageLayout([html.component('playground', createPlayground, {})])
