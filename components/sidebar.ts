import { html } from '../src/index'

const { nav, div, a, p } = html

type NavGroup = { label: string; items: { href: string; label: string }[] }

const navGroups: NavGroup[] = [
  {
    label: 'Getting Started',
    items: [
      { href: '/docs', label: 'Overview' },
      { href: '/docs/project-setup', label: 'Project Setup' },
    ],
  },
  {
    label: 'Virtual DOM',
    items: [
      { href: '/docs/virtual-dom', label: 'VNode Types' },
      { href: '/docs/html-proxy', label: 'HTML Proxy' },
    ],
  },
  {
    label: 'Rendering',
    items: [
      { href: '/docs/mount-dom', label: 'Mount DOM' },
      { href: '/docs/destroy-dom', label: 'Destroy DOM' },
      { href: '/docs/diffing', label: 'Diff Algorithm' },
      { href: '/docs/patch-dom', label: 'Reconciliation' },
    ],
  },
  {
    label: 'State & Events',
    items: [
      { href: '/docs/dispatcher', label: 'Dispatcher' },
      { href: '/docs/app', label: 'createApp' },
    ],
  },
  {
    label: 'Routing',
    items: [{ href: '/docs/routing', label: 'Router' }],
  },
  {
    label: 'Components',
    items: [
      { href: '/docs/components', label: 'Component Model' },
      { href: '/docs/reactive-vars', label: 'Reactive Variables' },
      { href: '/docs/memo', label: 'Memoization' },
    ],
  },
  {
    label: 'Deep Dives',
    items: [{ href: '/docs/full-cycle', label: 'Full Render Cycle' }],
  },
]

export function DocsSidebar(currentPath: string) {
  return nav(
    {
      class:
        'w-52 shrink-0 pr-6 hidden lg:block sticky top-[73px] self-start max-h-[calc(100vh-73px)] overflow-y-auto pb-8',
    },
    navGroups.map((group) =>
      div({ class: 'mb-5' }, [
        p(
          {
            class:
              'text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)] mb-1.5 px-2',
          },
          [group.label]
        ),
        ...group.items.map((item) => {
          const isActive = currentPath === item.href
          return a(
            {
              href: item.href,
              class: `block px-2 py-1.5 rounded-lg text-[13px] no-underline transition-colors ${
                isActive
                  ? 'bg-[var(--c-accent)]/10 text-[var(--c-accent)] font-semibold'
                  : 'text-[var(--c-dim)] hover:text-[var(--c-text)]'
              }`,
            },
            [item.label]
          )
        }),
      ])
    )
  )
}
