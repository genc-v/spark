import { html } from '../src/index'
import type { VNode } from '../src/index'

const { div, section, h2, h3, h4, p, span, hr, ul, li, strong } = html

// ── Section ──────────────────────────────────────────────────────────────────
// Top-level chapter with an anchor ID and a visual heading bar.

export function Sect(id: string, title: string, children: VNode[]) {
  return section({ class: 'mb-16 scroll-mt-24', id }, [
    div({ class: 'flex items-center gap-3 mb-7' }, [
      span({ class: 'w-1 h-6 rounded-full bg-[var(--c-accent)] shrink-0' }),
      h2({ class: 'text-[20px] font-bold tracking-tight text-[var(--c-text)]' }, [title]),
    ]),
    ...children,
  ])
}

// ── Subsection ────────────────────────────────────────────────────────────────

export function Sub(text: string, id?: string) {
  return h3(
    { class: 'text-[15px] font-semibold text-[var(--c-text)] mt-8 mb-2.5 scroll-mt-24', id },
    [text]
  )
}

// ── Sub-subsection ────────────────────────────────────────────────────────────

export function SubSub(text: string) {
  return h4(
    { class: 'text-[13px] font-semibold text-[var(--c-dim)] uppercase tracking-wider mt-6 mb-2' },
    [text]
  )
}

// ── Paragraph ─────────────────────────────────────────────────────────────────
// Accepts a plain string or an array of VNodes (for inline formatting).

export function Para(content: string | VNode[]) {
  if (typeof content === 'string') {
    return p({ class: 'text-[14.5px] leading-7 text-[var(--c-text)] opacity-80 mb-4' }, [content])
  }
  return p({ class: 'text-[14.5px] leading-7 text-[var(--c-text)] opacity-80 mb-4' }, content)
}

// ── Note / Callout ────────────────────────────────────────────────────────────

type NoteVariant = 'info' | 'warn' | 'tip' | 'danger'

const noteStyles: Record<
  NoteVariant,
  { border: string; bg: string; label: string; labelColor: string }
> = {
  info: {
    border: 'border-[var(--c-accent)]/40',
    bg: 'bg-[var(--c-accent)]/5',
    label: 'NOTE',
    labelColor: 'text-[var(--c-accent)]',
  },
  tip: {
    border: 'border-[var(--c-ok)]/40',
    bg: 'bg-[var(--c-ok)]/5',
    label: 'TIP',
    labelColor: 'text-[var(--c-ok)]',
  },
  warn: {
    border: 'border-[var(--c-warn)]/40',
    bg: 'bg-[var(--c-warn)]/5',
    label: 'WARNING',
    labelColor: 'text-[var(--c-warn)]',
  },
  danger: {
    border: 'border-[var(--c-err)]/40',
    bg: 'bg-[var(--c-err)]/5',
    label: 'IMPORTANT',
    labelColor: 'text-[var(--c-err)]',
  },
}

export function Note(content: string | VNode[], variant: NoteVariant = 'info') {
  const s = noteStyles[variant]
  return div(
    {
      class: `border-l-2 ${s.border} ${s.bg} rounded-r-xl px-4 py-3 my-5`,
    },
    [
      span(
        { class: `text-[10px] font-bold uppercase tracking-widest ${s.labelColor} block mb-1` },
        [s.label]
      ),
      typeof content === 'string'
        ? p({ class: 'text-[13.5px] leading-6 text-[var(--c-text)] opacity-80 m-0' }, [content])
        : p(
            { class: 'text-[13.5px] leading-6 text-[var(--c-text)] opacity-80 m-0' },
            content as VNode[]
          ),
    ]
  )
}

// ── API Entry ─────────────────────────────────────────────────────────────────
// For documenting a function signature with description and parameter list.

export function ApiEntry(
  signature: string,
  description: string,
  params?: Array<{ name: string; type: string; desc: string }>
) {
  return div(
    {
      class: 'rounded-xl border border-[var(--c-border)] bg-[var(--c-card)] overflow-hidden my-5',
    },
    [
      div({ class: 'px-5 py-3 bg-[var(--c-bg2)] border-b border-[var(--c-border)]' }, [
        span({ class: 'font-mono text-[13px] text-[var(--c-accent)] font-semibold' }, [signature]),
      ]),
      div({ class: 'px-5 py-4' }, [
        p(
          {
            class:
              'text-[14px] leading-6 text-[var(--c-text)] opacity-80 mb-0' +
              (params?.length ? ' mb-4' : ''),
          },
          [description]
        ),
        ...(params?.length
          ? [
              div(
                { class: 'border-t border-[var(--c-border)] pt-4 mt-4 flex flex-col gap-3' },
                params.map((param) =>
                  div({ class: 'flex gap-3 items-start' }, [
                    span(
                      { class: 'font-mono text-[12px] text-[var(--c-accent)] shrink-0 mt-0.5' },
                      [param.name]
                    ),
                    span(
                      { class: 'font-mono text-[11px] text-[var(--c-dim)] shrink-0 mt-0.5 pt-px' },
                      [param.type]
                    ),
                    span({ class: 'text-[13px] text-[var(--c-text)] opacity-70 leading-5' }, [
                      param.desc,
                    ]),
                  ])
                )
              ),
            ]
          : []),
      ]),
    ]
  )
}

// ── List ──────────────────────────────────────────────────────────────────────

export function List(items: Array<string | VNode[]>) {
  return ul(
    { class: 'my-4 flex flex-col gap-2 pl-0 list-none' },
    items.map((item) =>
      li(
        { class: 'flex items-start gap-2.5 text-[14px] leading-6 text-[var(--c-text)] opacity-80' },
        [
          span({ class: 'mt-2 w-1 h-1 rounded-full bg-[var(--c-accent)] shrink-0' }),
          div({}, typeof item === 'string' ? [item] : item),
        ]
      )
    )
  )
}

// ── Strong (bold inline) ──────────────────────────────────────────────────────

export function Bold(text: string) {
  return strong({ class: 'font-semibold text-[var(--c-text)]' }, [text])
}

// ── Divider ───────────────────────────────────────────────────────────────────

export function Divider() {
  return hr({ class: 'border-[var(--c-border)] my-8' })
}

// ── Flow Diagram helpers ───────────────────────────────────────────────────────
// For building vertical call-stack / data-flow diagrams.

export function FlowBox(
  label: string,
  sub?: string,
  variant: 'default' | 'accent' | 'ok' | 'warn' | 'dim' = 'default'
) {
  const styles: Record<string, string> = {
    default: 'bg-[var(--c-card)] border-[var(--c-border)] text-[var(--c-text)]',
    accent: 'bg-[var(--c-accent)]/10 border-[var(--c-accent)]/30 text-[var(--c-accent)]',
    ok: 'bg-[var(--c-ok)]/10 border-[var(--c-ok)]/30 text-[var(--c-ok)]',
    warn: 'bg-[var(--c-warn)]/10 border-[var(--c-warn)]/30 text-[var(--c-warn)]',
    dim: 'bg-[var(--c-bg2)] border-[var(--c-border)] text-[var(--c-dim)]',
  }
  return div(
    {
      class: `border rounded-lg px-4 py-2.5 font-mono text-[12px] self-start ${styles[variant]}`,
    },
    [
      div({ class: 'font-semibold' }, [label]),
      sub ? div({ class: 'text-[10px] opacity-60 mt-0.5' }, [sub]) : null,
    ]
  )
}

export function FlowArrow(label?: string) {
  return div({ class: 'flex flex-col items-start pl-4 py-0.5 gap-0.5' }, [
    div({ class: 'w-px h-3 bg-[var(--c-border)]' }),
    label
      ? span({ class: 'text-[10px] font-mono text-[var(--c-dim)] leading-none' }, ['↓  ' + label])
      : span({ class: 'text-[var(--c-dim)] text-xs leading-none' }, ['↓']),
  ])
}

export function FlowGroup(children: VNode[]) {
  return div({ class: 'flex flex-col gap-0 my-6 pl-0' }, children)
}
