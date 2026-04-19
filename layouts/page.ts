import { html } from '../src/index'
import type { VNode } from '../src/index'
import { Header } from '../components/header'

const { div, main } = html

export function PageLayout(children: VNode[]) {
  return div({ class: 'min-h-screen flex flex-col' }, [
    Header(),
    main({ class: 'flex-1 max-w-5xl mx-auto w-full px-6 py-12' }, children),
  ])
}
