// markdown.ts — Markdown → VNode renderer
//
// Supported syntax:
//   # / ## / ### / ####      headings
//   ```lang … ```            fenced code block (syntax-highlighted)
//   - item / * item          unordered list
//   1. item                  ordered list
//   > text                   blockquote
//   > [!NOTE] / [!TIP]
//   > [!WARNING] / [!IMPORTANT]   callout boxes
//   ---                      horizontal rule
//   `code`                   inline code
//   **bold**                 bold
//   *italic*                 italic
//   [text](href)             link

import { html } from '../src/index'
import type { VNode } from '../src/h'
import { CodeBlock } from '../components/code-block'

const { div, h1, h2, h3, h4, p, ul, li, a, strong, em, blockquote, hr, span, code } = html

type InlineChild = VNode | string

// ── Public helpers ───────────────────────────────────────────────────────────

export function plain(text: string): string {
  return text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim()
}

export function splitMarkdown(md: string): {
  title: string
  description: string
  body: string
} {
  const src = md.replace(/\r\n?/g, '\n')
  const lines = src.split('\n')
  let title = ''
  let description = ''
  let cursor = 0

  for (let i = 0; i < lines.length; i++) {
    const m = /^#\s+(.+)$/.exec(lines[i].trim())
    if (m) {
      title = plain(m[1])
      cursor = i + 1
      break
    }
  }

  const descBuf: string[] = []
  let descEnd = cursor
  while (descEnd < lines.length && !lines[descEnd].trim()) descEnd++
  while (descEnd < lines.length) {
    const t = lines[descEnd].trim()
    if (!t) break
    if (/^(#{1,4}\s|```|>\s|[-*]\s|\d+\.\s)/.test(t) || /^-{3,}$/.test(t)) break
    descBuf.push(t)
    descEnd++
  }
  description = plain(descBuf.join(' '))
  const body = lines.slice(descEnd).join('\n').replace(/^\n+/, '')
  return { title, description, body }
}

// ── Main parser ──────────────────────────────────────────────────────────────

export function parseMarkdown(md: string): VNode {
  const lines = md.replace(/\r\n?/g, '\n').split('\n')
  const out: VNode[] = []
  let i = 0

  while (i < lines.length) {
    const raw = lines[i]
    const line = raw.trim()

    if (!line) {
      i++
      continue
    }

    // Horizontal rule
    if (/^-{3,}$/.test(line)) {
      out.push(hr({ class: 'border-0 border-t border-[var(--c-border)] my-10' }))
      i++
      continue
    }

    // Fenced code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim() || undefined
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        body.push(lines[i])
        i++
      }
      i++
      out.push(CodeBlock(body.join('\n'), lang))
      continue
    }

    // Heading
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      out.push(headingFor(heading[1].length, parseInline(heading[2])))
      i++
      continue
    }

    // Blockquote / Callout
    if (line.startsWith('>')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buf.push(lines[i].trim().slice(1).trim())
        i++
      }
      const first = buf[0] ?? ''
      const calloutMatch = /^\[!(NOTE|TIP|WARNING|IMPORTANT)\]$/.exec(first)
      if (calloutMatch) {
        const kind = calloutMatch[1] as 'NOTE' | 'TIP' | 'WARNING' | 'IMPORTANT'
        const body = buf.slice(1).join(' ')
        out.push(callout(kind, body))
      } else {
        out.push(
          blockquote(
            {
              class:
                'border-l-2 border-[var(--c-accent)]/50 bg-[var(--c-accent)]/5 pl-4 pr-4 py-3 my-5 rounded-r-lg',
            },
            [
              p(
                {
                  class: 'text-[14px] leading-6 text-[var(--c-dim)] m-0 italic',
                },
                parseInline(buf.join(' '))
              ),
            ]
          )
        )
      }
      continue
    }

    // Unordered list
    if (/^[-*]\s+/.test(line)) {
      const items: VNode[] = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        const text = lines[i].trim().replace(/^[-*]\s+/, '')
        items.push(
          li(
            {
              class:
                'flex items-start gap-2.5 text-[14.5px] leading-7 text-[var(--c-text)] opacity-80',
            },
            [
              span({
                class: 'mt-2.5 w-1 h-1 rounded-full bg-[var(--c-accent)] shrink-0',
              }),
              div({}, parseInline(text)),
            ]
          )
        )
        i++
      }
      out.push(ul({ class: 'my-4 flex flex-col gap-1 list-none pl-0' }, items))
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: VNode[] = []
      let n = 1
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const text = lines[i].trim().replace(/^\d+\.\s+/, '')
        items.push(
          li(
            {
              class:
                'flex items-start gap-3 text-[14.5px] leading-7 text-[var(--c-text)] opacity-80',
            },
            [
              span(
                {
                  class:
                    'text-[var(--c-accent)] font-semibold text-[13px] shrink-0 w-5 text-right mt-0.5',
                },
                [String(n++) + '.']
              ),
              div({}, parseInline(text)),
            ]
          )
        )
        i++
      }
      out.push(ul({ class: 'my-4 flex flex-col gap-1 list-none pl-0' }, items))
      continue
    }

    // Paragraph
    const paraLines: string[] = []
    while (i < lines.length) {
      const l = lines[i].trim()
      if (!l) break
      if (/^(#{1,4}\s|```|>\s|[-*]\s|\d+\.\s)/.test(l) || /^-{3,}$/.test(l)) break
      paraLines.push(l)
      i++
    }
    if (paraLines.length) {
      out.push(
        p(
          {
            class: 'text-[14.5px] leading-7 text-[var(--c-text)] opacity-80 mb-4',
          },
          parseInline(paraLines.join(' '))
        )
      )
    }
  }

  return div({ class: 'markdown-content max-w-none' }, out)
}

// ── Callout boxes ─────────────────────────────────────────────────────────────

const calloutConfig = {
  NOTE: {
    label: 'Note',
    border: 'border-[var(--c-accent)]/40',
    bg: 'bg-[var(--c-accent)]/5',
    text: 'text-[var(--c-accent)]',
  },
  TIP: {
    label: 'Tip',
    border: 'border-[var(--c-ok)]/40',
    bg: 'bg-[var(--c-ok)]/5',
    text: 'text-[var(--c-ok)]',
  },
  WARNING: {
    label: 'Warning',
    border: 'border-[var(--c-warn)]/40',
    bg: 'bg-[var(--c-warn)]/5',
    text: 'text-[var(--c-warn)]',
  },
  IMPORTANT: {
    label: 'Important',
    border: 'border-[var(--c-err)]/40',
    bg: 'bg-[var(--c-err)]/5',
    text: 'text-[var(--c-err)]',
  },
}

function callout(kind: keyof typeof calloutConfig, body: string): VNode {
  const c = calloutConfig[kind]
  return div({ class: `border-l-2 ${c.border} ${c.bg} rounded-r-xl px-4 py-3 my-5` }, [
    span(
      {
        class: `text-[10px] font-bold uppercase tracking-widest ${c.text} block mb-1`,
      },
      [c.label]
    ),
    p(
      {
        class: 'text-[13.5px] leading-6 text-[var(--c-text)] opacity-80 m-0',
      },
      parseInline(body)
    ),
  ])
}

// ── Heading factory ───────────────────────────────────────────────────────────

function headingFor(level: number, inline: InlineChild[]): VNode {
  switch (level) {
    case 1:
      return h1(
        {
          class: 'text-[28px] font-bold tracking-tight mb-3 text-[var(--c-text)]',
        },
        inline
      )
    case 2:
      return h2(
        {
          class:
            'text-[19px] font-bold tracking-tight mt-14 mb-5 text-[var(--c-text)] flex items-center gap-3',
        },
        [span({ class: 'w-1 h-5 rounded-full bg-[var(--c-accent)] shrink-0' }), ...inline]
      )
    case 3:
      return h3({ class: 'text-[15px] font-semibold mt-8 mb-2.5 text-[var(--c-text)]' }, inline)
    default:
      return h4(
        {
          class: 'text-[11px] font-bold uppercase tracking-widest text-[var(--c-accent)] mt-6 mb-2',
        },
        inline
      )
  }
}

// ── Inline parser ─────────────────────────────────────────────────────────────

function parseInline(text: string): InlineChild[] {
  const out: InlineChild[] = []
  let buf = ''
  const flush = () => {
    if (buf) {
      out.push(buf)
      buf = ''
    }
  }

  let i = 0
  while (i < text.length) {
    const ch = text[i]

    // Inline code
    if (ch === '`') {
      const end = text.indexOf('`', i + 1)
      if (end > i) {
        flush()
        out.push(
          code(
            {
              class:
                'text-[var(--c-accent)] bg-[var(--c-accent)]/10 px-1.5 py-0.5 rounded font-mono text-[0.875em] border border-[var(--c-accent)]/15',
            },
            [text.slice(i + 1, end)]
          )
        )
        i = end + 1
        continue
      }
    }

    // Bold
    if (ch === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2)
      if (end > i + 1) {
        flush()
        out.push(
          strong(
            { class: 'font-semibold text-[var(--c-text)]' },
            parseInline(text.slice(i + 2, end))
          )
        )
        i = end + 2
        continue
      }
    }

    // Italic
    if (ch === '*') {
      const end = text.indexOf('*', i + 1)
      if (end > i) {
        flush()
        out.push(em({ class: 'italic opacity-90' }, parseInline(text.slice(i + 1, end))))
        i = end + 1
        continue
      }
    }

    // Link
    if (ch === '[') {
      const closeBracket = text.indexOf(']', i + 1)
      if (closeBracket > i && text[closeBracket + 1] === '(') {
        const closeParen = text.indexOf(')', closeBracket + 2)
        if (closeParen > closeBracket) {
          flush()
          out.push(
            a(
              {
                href: text.slice(closeBracket + 2, closeParen),
                class:
                  'text-[var(--c-link)] underline underline-offset-2 decoration-[var(--c-link)]/30 hover:decoration-[var(--c-link)] transition-colors',
              },
              parseInline(text.slice(i + 1, closeBracket))
            )
          )
          i = closeParen + 1
          continue
        }
      }
    }

    buf += ch
    i++
  }
  flush()
  return out
}
