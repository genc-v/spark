import { html } from '../src/index'

const { a, div, span } = html

// ── Topic Card ────────────────────────────────────────────────────────────────
// Used on the /docs index grid. Clicking navigates to the topic page.

export function TopicCard(title: string, desc: string, href: string) {
  return a(
    {
      href,
      class:
        'block p-5 rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] hover:border-[var(--c-accent)]/40 hover:bg-[var(--c-accent)]/5 no-underline transition-all group',
    },
    [
      div(
        {
          class: 'flex items-center justify-between mb-2',
        },
        [
          span(
            {
              class:
                'text-[13.5px] font-semibold text-[var(--c-text)] group-hover:text-[var(--c-accent)] transition-colors',
            },
            [title]
          ),
          span(
            {
              class:
                'text-[var(--c-dim)] group-hover:text-[var(--c-accent)] transition-all group-hover:translate-x-0.5 text-sm',
            },
            ['→']
          ),
        ]
      ),
      div({ class: 'text-[13px] text-[var(--c-dim)] leading-5' }, [desc]),
    ]
  )
}

// ── Stat / Info Card ──────────────────────────────────────────────────────────
// Small card for showing a key/value pair.

export function StatCard(label: string, value: string) {
  return div(
    {
      class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] p-4',
    },
    [
      div({ class: 'text-[11px] font-bold uppercase tracking-widest text-[var(--c-dim)] mb-1' }, [
        label,
      ]),
      div({ class: 'text-[15px] font-semibold font-mono text-[var(--c-text)]' }, [value]),
    ]
  )
}
