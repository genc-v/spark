export interface NavItem {
  href: string
  label: string
  children?: NavItem[]
}

export const outline: NavItem[] = [
  { href: '/docs', label: 'Overview' },
  { href: '/docs/getting-started', label: 'Getting Started' },
  {
    href: '#',
    label: 'How It Works',
    children: [
      { href: '/docs/how-it-works/vdom', label: 'Virtual DOM' },
      { href: '/docs/how-it-works/state', label: 'State & Reducers' },
      { href: '/docs/how-it-works/cycle', label: 'Render Cycle' },
      { href: '/docs/how-it-works/reconciliation', label: 'Reconciliation' },
    ],
  },
  { href: '/docs/api', label: 'API Reference' },
  { href: '/docs/reactive-vars', label: 'Reactive Variables' },
  { href: '/docs/routing', label: 'Routing' },
  { href: '/docs/architecture', label: 'Architecture' },
  { href: '/docs/files', label: 'File Map' },
  { href: '/docs/project-structure', label: 'Project Structure' },
  {
    href: '#',
    label: 'Examples',
    children: [
      { href: '/docs/examples/counter', label: 'Counter' },
      { href: '/docs/examples/timeouts', label: 'Counter + setTimeout' },
      { href: '/docs/examples/todo', label: 'Todo List' },
      { href: '/docs/examples/toggle', label: 'Show / Hide' },
      { href: '/docs/examples/styles', label: 'Dynamic Styles' },
      { href: '/docs/examples/input', label: 'Form Input' },
      { href: '/docs/examples/fetch', label: 'Async / Fetch' },
      { href: '/docs/examples/complex-state', label: 'Complex State' },
      { href: '/docs/memo-example', label: 'Memo example' },
    ],
  },
]

function flatOutline(): NavItem[] {
  const flat: NavItem[] = []
  for (const item of outline) {
    if (item.href !== '#') flat.push(item)
    for (const c of item.children ?? []) flat.push(c)
  }
  return flat
}

export function prevNext(currentHref: string) {
  const flat = flatOutline()
  const idx = flat.findIndex((i) => i.href === currentHref)
  return {
    prev: idx > 0 ? flat[idx - 1] : null,
    next: idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null,
  }
}
