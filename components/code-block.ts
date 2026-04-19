import { html } from '../src/index'
import { highlight } from '../utils/highlight'

const { div, span, pre, code, button } = html

export function CodeBlock(text: string, title?: string) {
  return div(
    {
      class: 'rounded-xl overflow-hidden my-5 border border-[var(--c-border)] group',
    },
    [
      div(
        {
          class:
            'px-4 py-2.5 bg-[var(--c-bg2)] border-b border-[var(--c-border)] flex items-center justify-between',
        },
        [
          div({ class: 'flex items-center gap-3' }, [
            div({ class: 'flex gap-1.5' }, [
              span({ class: 'w-2.5 h-2.5 rounded-full bg-[#ff5f56]' }),
              span({ class: 'w-2.5 h-2.5 rounded-full bg-[#ffbd2e]' }),
              span({ class: 'w-2.5 h-2.5 rounded-full bg-[#27c93f]' }),
            ]),
            title
              ? span(
                  {
                    class: 'text-[11px] font-mono text-[var(--c-dim)] uppercase tracking-widest',
                  },
                  [title]
                )
              : null,
          ]),
          button(
            {
              class:
                'text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)] hover:text-[var(--c-text)] opacity-0 group-hover:opacity-100 transition-all cursor-pointer',
              on: {
                click: (e: Event) => {
                  navigator.clipboard.writeText(text)
                  const btn = e.currentTarget as HTMLButtonElement
                  btn.innerText = 'COPIED!'
                  setTimeout(() => {
                    btn.innerText = 'COPY'
                  }, 2000)
                },
              },
            },
            ['COPY']
          ),
        ]
      ),
      pre(
        {
          class: 'px-5 py-4 overflow-x-auto m-0 bg-[var(--c-code)] text-[13px] leading-relaxed',
        },
        [code({ class: 'font-mono' }, highlight(text))]
      ),
    ]
  )
}

export function InlineCode(text: string) {
  return code(
    {
      class:
        'text-[0.85em] bg-[var(--c-accent)]/10 text-[var(--c-accent)] px-1.5 py-0.5 rounded font-mono',
    },
    [text]
  )
}
