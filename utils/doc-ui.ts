// doc-ui.ts — diagram and demo utilities for documentation pages
//
// Typography / prose → components/prose.ts
// Code blocks        → components/code-block.ts
// Cards              → components/card.ts

export { CodeBlock, InlineCode } from '../components/code-block'
export { TopicCard, StatCard } from '../components/card'
export {
  Sect,
  Sub,
  SubSub,
  Para,
  Note,
  ApiEntry,
  List,
  Bold,
  Divider,
  FlowBox,
  FlowArrow,
  FlowGroup,
} from '../components/prose'

import { html, type Emit } from '../src/index'
import { CodeBlock } from '../components/code-block'

const { div, span, p, button } = html

// ── Live Demo Box ─────────────────────────────────────────────────────────────

export function DemoBox(
  title: string,
  desc: string,
  children: Parameters<typeof div>[1],
  codeString?: string,
  state?: any,
  emit?: Emit
) {
  const showCode = state?.showCode?.[title]

  return div(
    {
      class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] overflow-hidden my-5',
    },
    [
      div(
        {
          class:
            'px-5 py-3 border-b border-[var(--c-border)] flex items-center justify-between bg-[var(--c-bg2)]',
        },
        [
          div({ class: 'flex items-center gap-2' }, [
            span({
              class: 'w-2 h-2 rounded-full bg-[var(--c-ok)] animate-pulse',
            }),
            span(
              {
                class: 'text-[11px] font-bold uppercase tracking-widest text-[var(--c-ok)]',
              },
              ['Live']
            ),
            span({ class: 'text-[12px] text-[var(--c-dim)]' }, [title]),
          ]),
          codeString && emit
            ? button(
                {
                  class:
                    'text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)] hover:text-[var(--c-text)] transition-colors cursor-pointer',
                  on: { click: () => emit('toggle-code', title) },
                },
                [showCode ? 'HIDE CODE' : 'SHOW CODE']
              )
            : null,
        ]
      ),
      desc
        ? div({ class: 'px-5 py-2.5 border-b border-[var(--c-border)]' }, [
            p({ class: 'text-[13px] text-[var(--c-dim)] m-0' }, [desc]),
          ])
        : null,
      div({ class: 'p-5' }, children),
      showCode && codeString ? CodeBlock(codeString, 'source') : null,
    ]
  )
}

// ── Button ────────────────────────────────────────────────────────────────────

export function Btn(
  label: string,
  handler: () => void,
  variant: 'primary' | 'secondary' | 'danger' = 'secondary'
) {
  const { button } = html
  const styles: Record<string, string> = {
    primary: 'bg-[var(--c-accent)] text-white hover:opacity-90 border-0',
    secondary:
      'bg-[var(--c-bg2)] border border-[var(--c-border)] text-[var(--c-text)] hover:bg-[var(--c-bg3)]',
    danger:
      'bg-[var(--c-err)]/10 border border-[var(--c-err)]/20 text-[var(--c-err)] hover:bg-[var(--c-err)]/20',
  }
  return button(
    {
      class: `px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${styles[variant]}`,
      on: { click: handler },
    },
    [label]
  )
}
