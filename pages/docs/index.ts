import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { DocsLayout } from '../../layouts'
import { TopicCard } from '../../components/card'

const { h1, div, p } = html

function group(label: string, cards: ReturnType<typeof TopicCard>[]) {
  return div({ class: 'mb-8' }, [
    div(
      {
        class: 'text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)] mb-3',
      },
      [label]
    ),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, cards),
  ])
}

export default (state: State, _emit: Emit) =>
  DocsLayout(
    [
      div({ class: 'mb-10' }, [
        h1({ class: 'text-[28px] font-bold tracking-tight mb-3' }, ['Documentation']),
        p({ class: 'text-[15px] text-[var(--c-dim)] leading-7 max-w-xl' }, [
          'Low-level guide to every file, function, and data flow in the framework — from the HTML entry point to the final DOM paint.',
        ]),
      ]),

      group('Getting Started', [
        TopicCard(
          'Project Setup',
          'How index.html, Vite, and main.ts boot the framework from zero.',
          '/docs/project-setup'
        ),
      ]),

      group('Virtual DOM', [
        TopicCard(
          'VNode Types',
          'TextNode, ElementNode, FragmentNode, ComponentNode — the four shapes of the virtual tree.',
          '/docs/virtual-dom'
        ),
        TopicCard(
          'HTML Proxy',
          'How html.div(...) works. The Proxy object, TagFn overloads, and special methods.',
          '/docs/html-proxy'
        ),
      ]),

      group('Rendering', [
        TopicCard(
          'Mount DOM',
          'First render: walking a VNode tree and creating real DOM nodes from scratch.',
          '/docs/mount-dom'
        ),
        TopicCard(
          'Destroy DOM',
          'Teardown: removing DOM nodes and cleaning up event listeners to prevent memory leaks.',
          '/docs/destroy-dom'
        ),
        TopicCard(
          'Diff Algorithm',
          'arraysDiffSequence: the minimum add/remove/move/noop sequence to transform one children list into another.',
          '/docs/diffing'
        ),
        TopicCard(
          'Reconciliation',
          'patchDOM: diffing old vs new VNode trees and applying only the changes that are necessary.',
          '/docs/patch-dom'
        ),
      ]),

      group('State & Events', [
        TopicCard(
          'Dispatcher',
          'The event bus: subscribe, dispatch, afterEveryCommand. How emit() reaches reducers.',
          '/docs/dispatcher'
        ),
        TopicCard(
          'createApp',
          'Wiring state, reducers, and a view into a self-contained update loop with RAF batching.',
          '/docs/app'
        ),
      ]),

      group('Routing', [
        TopicCard(
          'Router',
          'File-based SPA routing: toRoutePath, compile, buildRoutes, matchRoute, link interception.',
          '/docs/routing'
        ),
      ]),

      group('Components', [
        TopicCard(
          'Component Model',
          'Factory functions, local state via closures, component keys, and the full lifecycle.',
          '/docs/components'
        ),
        TopicCard(
          'Reactive Variables',
          'createVar: local state that auto-schedules re-renders without going through reducers.',
          '/docs/reactive-vars'
        ),
        TopicCard(
          'Memoization',
          'memo(): shallow prop equality that returns the same VNode to skip entire subtree diffs.',
          '/docs/memo'
        ),
      ]),

      group('Deep Dives', [
        TopicCard(
          'Full Render Cycle',
          'End-to-end trace: user click → emit → reducer → RAF → patchDOM → browser paint.',
          '/docs/full-cycle'
        ),
      ]),
    ],
    (state as any).route?.pathname ?? '/docs'
  )
