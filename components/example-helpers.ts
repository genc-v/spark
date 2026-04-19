import { html } from '../src/index'

const { div, span, p } = html

export function demoCard(
  title: string,
  arg2: string | ReturnType<typeof div>[],
  arg3?: ReturnType<typeof div>[]
) {
  const desc = typeof arg2 === 'string' ? arg2 : undefined
  const children = typeof arg2 === 'string' ? arg3! : arg2

  const cardChildren = [
    div(
      {
        class:
          'px-5 py-3 border-b border-[var(--c-border)] bg-[var(--c-bg2)] flex items-center gap-2',
      },
      [
        span({
          class: 'w-2 h-2 rounded-full bg-[var(--c-ok)] animate-pulse',
        }),
        span(
          {
            class: 'text-[11px] font-bold uppercase tracking-widest text-[var(--c-ok)]',
          },
          ['Live']
        ),
        span({ class: 'text-xs text-[var(--c-dim)]' }, [title]),
      ]
    ),
  ]

  if (desc) {
    cardChildren.push(
      div({ class: 'px-5 py-3 border-b border-[var(--c-border)]' }, [
        p({ class: 'text-[13px] text-[var(--c-dim)] m-0' }, [desc]),
      ])
    )
  }

  cardChildren.push(div({ class: 'p-5' }, children))

  return div(
    {
      class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] overflow-hidden mb-6',
    },
    cardChildren
  )
}

export function fwCard(name: string, color: string, snippet: string, note: string) {
  const isCssVar = color.startsWith('var(')
  return div(
    {
      class:
        'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] p-4 flex flex-col gap-3',
    },
    [
      div(
        {
          class: 'text-[11px] font-bold uppercase tracking-widest',
          style: { color: isCssVar ? color : color },
        },
        [name]
      ),
      div(
        {
          class:
            'font-mono text-[11px] bg-[var(--c-bg)] rounded-lg px-3 py-2.5 leading-relaxed text-[var(--c-text)] opacity-80 overflow-x-auto',
          style: { whiteSpace: 'pre' },
        },
        [snippet]
      ),
      div({ class: 'text-[12px] text-[var(--c-dim)] leading-5' }, [note]),
    ]
  )
}

export function infoBox(title: string, desc: string) {
  return div(
    {
      class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] p-4',
    },
    [
      div(
        {
          class: 'text-[12px] font-semibold text-[var(--c-accent)] mb-1.5',
        },
        [title]
      ),
      div({ class: 'text-[12px] text-[var(--c-dim)] leading-5' }, [desc]),
    ]
  )
}
