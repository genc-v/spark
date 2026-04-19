import { html } from '../src/index'

const { div, h1, p, a } = html

export function NotFound() {
  return div({ class: 'min-h-screen flex items-center justify-center' }, [
    div({ class: 'text-center anim-scale' }, [
      h1({ class: 'text-7xl font-black text-[var(--c-accent)] mb-4' }, ['404']),
      p({ class: 'text-[var(--c-dim)] mb-6' }, ["This page doesn't exist."]),
      a({ href: '/', class: 'text-[var(--c-link)] text-sm' }, ['← Go home']),
    ]),
  ])
}
