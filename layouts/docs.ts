import { html } from '../src/index'
import type { VNode } from '../src/index'
import { Header } from '../components/header'
import { DocsSidebar } from '../components/sidebar'

const { div, main } = html

export function DocsLayout(children: VNode[], currentPath: string = '/docs') {
  return div({ class: 'min-h-screen flex flex-col' }, [
    Header(),
    div({ class: 'max-w-6xl mx-auto w-full px-6 py-10 flex gap-10' }, [
      DocsSidebar(currentPath),
      main({ class: 'flex-1 min-w-0 max-w-3xl' }, children),
    ]),
  ])
}
