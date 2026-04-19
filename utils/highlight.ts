import { html } from '../src/index'

const { span } = html

export type Token = { t: string; c: string }

const TK = {
  kw: 'text-[#f0abfc] dark:text-[#f0abfc]',
  fn: 'text-[#c4b5fd] dark:text-[#c4b5fd]',
  str: 'text-[#86efac] dark:text-[#86efac]',
  num: 'text-[#93c5fd] dark:text-[#93c5fd]',
  cm: 'text-[var(--c-dim)] italic',
  pu: 'text-[var(--c-dim)]',
  at: 'text-[#fbbf24]',
  pl: 'text-[var(--c-text)]',
}

const KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'while',
  'do',
  'import',
  'export',
  'from',
  'default',
  'type',
  'interface',
  'class',
  'extends',
  'new',
  'true',
  'false',
  'null',
  'undefined',
  'async',
  'await',
  'of',
  'in',
  'as',
  'this',
  'void',
  'typeof',
  'instanceof',
])

export function tokenize(src: string): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (ch === '/' && src[i + 1] === '/') {
      let j = i
      while (j < src.length && src[j] !== '\n') j++
      out.push({ t: src.slice(i, j), c: TK.cm })
      i = j
      continue
    }
    if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      const j = end === -1 ? src.length : end + 2
      out.push({ t: src.slice(i, j), c: TK.cm })
      i = j
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch
      let j = i + 1
      while (j < src.length && src[j] !== q) {
        if (src[j] === '\\') j += 2
        else j++
      }
      j++
      out.push({ t: src.slice(i, j), c: TK.str })
      i = j
      continue
    }
    if (/[0-9]/.test(ch)) {
      let j = i
      while (j < src.length && /[0-9.]/.test(src[j])) j++
      out.push({ t: src.slice(i, j), c: TK.num })
      i = j
      continue
    }
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i
      while (j < src.length && /[a-zA-Z0-9_$]/.test(src[j])) j++
      const word = src.slice(i, j)
      if (KEYWORDS.has(word)) out.push({ t: word, c: TK.kw })
      else if (word[0] >= 'A' && word[0] <= 'Z') out.push({ t: word, c: TK.at })
      else if (src[j] === '(') out.push({ t: word, c: TK.fn })
      else out.push({ t: word, c: TK.pl })
      i = j
      continue
    }
    let j = i + 1
    while (j < src.length && !/[a-zA-Z0-9_$'"`/]/.test(src[j]) && src[j] !== '\n') j++
    out.push({ t: src.slice(i, j), c: TK.pu })
    i = j
  }
  return out
}

export function highlight(src: string) {
  return tokenize(src).map((tk) => span({ class: tk.c }, [tk.t]))
}
