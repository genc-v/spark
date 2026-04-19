import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { demoCard, fwCard, infoBox } from '../../components/example-helpers'
import { scheduleRender } from '../../utils/var'
import { CodeBlock } from '../../components/code-block'

const { div, h1, h2, p, button, input, span, ul, li } = html

const SOURCE = `interface Todo { id: number; text: string; done: boolean }

function createTodo() {
  let todos: Todo[] = [];
  let nextId = 1;
  let draft = "";

  const add = () => {
    if (!draft.trim()) return;
    todos = [...todos, { id: nextId++, text: draft.trim(), done: false }];
    draft = "";
    scheduleRender();
  };

  const toggle = (id: number) => {
    todos = todos.map(t => t.id === id ? { ...t, done: !t.done } : t);
    scheduleRender();
  };

  const remove = (id: number) => {
    todos = todos.filter(t => t.id !== id);
    scheduleRender();
  };

  return () => {
    const remaining = todos.filter(t => !t.done).length;
    return div({ class: "max-w-sm mx-auto py-6" }, [
      // input row
      div({ class: "flex gap-2 mb-4" }, [
        input({
          class: "flex-1 ...",
          value: draft,
          placeholder: "Add a task...",
          on: {
            input: (e) => { draft = (e.target as HTMLInputElement).value; },
            keydown: (e) => { if ((e as KeyboardEvent).key === "Enter") add(); },
          },
        }),
        button({ on: { click: add } }, ["Add"]),
      ]),
      // list
      ul({}, todos.map(todo => li({}, [
        button({ on: { click: () => toggle(todo.id) } }, [todo.done ? "✓" : "○"]),
        span({ class: todo.done ? "line-through opacity-50" : "" }, [todo.text]),
        button({ on: { click: () => remove(todo.id) } }, ["×"]),
      ]))),
      // footer
      span({}, [\`\${remaining} remaining\`]),
    ]);
  };
}`

interface Todo {
  id: number
  text: string
  done: boolean
}

function createTodo() {
  let todos: Todo[] = [
    { id: 1, text: 'Read the docs', done: true },
    { id: 2, text: 'Build something cool', done: false },
  ]
  let nextId = 3
  let draft = ''

  const add = () => {
    if (!draft.trim()) return
    todos = [...todos, { id: nextId++, text: draft.trim(), done: false }]
    draft = ''
    scheduleRender()
  }

  const toggle = (id: number) => {
    todos = todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    scheduleRender()
  }

  const remove = (id: number) => {
    todos = todos.filter((t) => t.id !== id)
    scheduleRender()
  }

  const clearDone = () => {
    todos = todos.filter((t) => !t.done)
    scheduleRender()
  }

  return () => {
    const remaining = todos.filter((t) => !t.done).length
    const done = todos.length - remaining

    return div({ class: 'max-w-md mx-auto py-4' }, [
      div({ class: 'flex gap-2 mb-5' }, [
        input({
          class:
            'flex-1 bg-[var(--c-bg2)] border border-[var(--c-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--c-text)] placeholder:text-[var(--c-dim)] outline-none focus:border-[var(--c-accent)]',
          value: draft,
          placeholder: 'Add a task…',
          on: {
            input: (e: Event) => {
              draft = (e.target as HTMLInputElement).value
            },
            keydown: (e: Event) => {
              if ((e as KeyboardEvent).key === 'Enter') add()
            },
          },
        }),
        button(
          {
            class:
              'px-4 py-2.5 bg-[var(--c-accent)] text-white rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0',
            on: { click: add },
          },
          ['Add']
        ),
      ]),

      todos.length === 0
        ? div({ class: 'text-center py-10 text-[var(--c-dim)] text-sm' }, [
            'No tasks yet. Add one above.',
          ])
        : ul({ class: 'flex flex-col gap-2 list-none pl-0 mb-4' }, [
            ...todos.map((todo) =>
              li(
                {
                  class:
                    'flex items-center gap-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] px-4 py-3',
                },
                [
                  button(
                    {
                      class: `w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                        todo.done
                          ? 'bg-[var(--c-ok)] border-[var(--c-ok)] text-white'
                          : 'border-[var(--c-border)] bg-transparent hover:border-[var(--c-accent)]'
                      }`,
                      on: { click: () => toggle(todo.id) },
                    },
                    [todo.done ? '✓' : '']
                  ),
                  span(
                    {
                      class: `flex-1 text-sm transition-all ${
                        todo.done ? 'line-through text-[var(--c-dim)]' : 'text-[var(--c-text)]'
                      }`,
                    },
                    [todo.text]
                  ),
                  button(
                    {
                      class:
                        'text-[var(--c-dim)] hover:text-[var(--c-err)] transition-colors cursor-pointer text-lg leading-none',
                      on: { click: () => remove(todo.id) },
                    },
                    ['×']
                  ),
                ]
              )
            ),
          ]),

      div(
        {
          class: 'flex items-center justify-between text-xs text-[var(--c-dim)]',
        },
        [
          span({}, [`${remaining} remaining · ${done} done`]),
          done > 0
            ? button(
                {
                  class:
                    'text-[var(--c-dim)] hover:text-[var(--c-err)] transition-colors cursor-pointer',
                  on: { click: clearDone },
                },
                ['Clear done']
              )
            : null,
        ]
      ),
    ])
  }
}

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-8' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-2' }, ['Todo List']),
      p({ class: 'text-[var(--c-dim)] text-[15px] leading-7' }, [
        'Conditional rendering, list diffing with add/remove, and closure-based state — all in one component.',
      ]),
    ]),

    demoCard('Todo Demo', [html.component('todo-demo', createTodo, {})]),

    h2({ class: 'text-[16px] font-semibold mb-3 mt-8' }, ['What this demonstrates']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6' }, [
      infoBox(
        'List diffing',
        'arraysDiffSequence computes exactly which items were added, removed, or stayed the same'
      ),
      infoBox(
        'Conditional render',
        'null children are filtered — the empty state and list never coexist in the tree'
      ),
      infoBox(
        'Immutable updates',
        'todos = [...todos, newTodo] — spreading produces a new array, never mutates'
      ),
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3 mt-8' }, ['Source']),
    CodeBlock(SOURCE, 'todo.ts'),

    h2({ class: 'text-[16px] font-semibold mb-2 mt-10' }, ['Why this example']),
    p({ class: 'text-[14px] text-[var(--c-dim)] leading-7 mb-6 max-w-2xl' }, [
      'A todo list combines the four core operations every real app needs: render a list, add to it, remove from it, and toggle item state. It exposes whether a framework naively destroys and rebuilds the whole list on each change, or computes the minimum edit. The difference is invisible at 5 items but critical at 500.',
    ]),

    h2({ class: 'text-[16px] font-semibold mb-3' }, ['How other frameworks handle this']),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      fwCard(
        'React',
        '#61dafb',
        `const [todos, setTodos] = useState([]);\n\n// Adding: spread a new array\nsetTodos(prev => [...prev, newItem]);\n\n// Each item needs key={todo.id}\n// Without key, React falls back to\n// index-based matching — broken on remove.`,
        "React's reconciler uses keys to match old and new list items. Without keys it re-uses DOM nodes in order — deleting item 0 makes React think items 1..n all changed content. With keys, reconciliation is correct. React.memo can prevent unchanged items from re-rendering but requires explicit opt-in on every list item component."
      ),
      fwCard(
        'Vue',
        '#42b883',
        `const todos = reactive([]);\n\n// Vue tracks array mutations:\ntodos.push(newItem);  // triggers re-render\ntodos.splice(i, 1);   // tracks removal\n\n// v-for="todo in todos" :key="todo.id"`,
        "Vue's reactivity system intercepts array mutations (push, splice, sort) via Proxy. The template compiler generates efficient render functions. v-for with :key maps to a keyed patch algorithm similar to this framework's — MOVE ops avoid unnecessary DOM writes."
      ),
      fwCard(
        'Svelte',
        '#ff3e00',
        `let todos = $state([]);\n\n// Assignment triggers update:\ntodos = [...todos, newItem];\n\n// {#each todos as todo (todo.id)}\n//   <li>...</li>\n// {/each}`,
        'Svelte compiles {#each} with a key into direct DOM mutations — no VDOM at all. The compiler emits imperative code that inserts, removes, and moves real DOM nodes. Fastest possible list updates because there is no virtual tree to diff. Trade-off: less flexible than a programmatic VDOM.'
      ),
      fwCard(
        'This framework',
        'var(--c-accent)',
        `let todos: Todo[] = [];\n\n// Plain array, plain mutation:\ntodos = [...todos, newItem];\n\n// Rendered as:\nul({}, todos.map(t => li({ key: t.id }, [...])))\n// arraysDiffSequence finds minimum patch.`,
        'arraysDiffSequence computes the exact sequence of ADD, REMOVE, MOVE, and NOOP ops. A deletion produces one REMOVE and zero other DOM writes. A reorder produces MOVE ops using insertBefore on existing nodes — the element is never destroyed and remounted, its event listeners survive intact.'
      ),
    ]),
  ])
