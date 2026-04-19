import { html } from '../../src/index'
import type { State } from '../../interfaces'
import type { Emit } from '../../src/index'
import { PageLayout } from '../../layouts'
import { TopicCard } from '../../components/card'

const { h1, div, p } = html

export default (_state: State, _emit: Emit) =>
  PageLayout([
    div({ class: 'mb-10' }, [
      h1({ class: 'text-[28px] font-bold tracking-tight mb-3' }, ['Examples']),
      p({ class: 'text-[15px] text-[var(--c-dim)] leading-7' }, [
        'Live demos built with the framework. Each shows the source code alongside the running output.',
      ]),
    ]),

    div(
      {
        class: 'mb-4 text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)]',
      },
      ['Interactive']
    ),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10' }, [
      TopicCard(
        'Counter',
        'Increment, decrement, and reset. The minimal state + renderer example.',
        '/examples/counter'
      ),
      TopicCard(
        'Todo List',
        'Add, complete, and delete tasks. Conditional rendering + list diffing.',
        '/examples/todo'
      ),
      TopicCard(
        'Components',
        'Local state via closures, reactive variables, and named keys.',
        '/examples/components'
      ),
      TopicCard(
        'Large List',
        'Render and manipulate 500–5000 items to see the diff algorithm in action.',
        '/examples/list'
      ),
    ]),

    div(
      {
        class: 'mb-4 text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)]',
      },
      ['Extreme']
    ),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10' }, [
      TopicCard(
        'Paint Grid',
        '2,400 keyed cells. Click and drag to paint — only changed cells get a DOM write.',
        '/examples/grid'
      ),
      TopicCard(
        'Live Animation',
        'Up to 500 orbs updated 60fps via a RAF loop. patchStyles on every frame, zero remounts.',
        '/examples/animation'
      ),
      TopicCard(
        'Cell Storm',
        '1,024 cells updated at up to 64,000 changes/sec. Maximum patchKeyedChildren throughput.',
        '/examples/storm'
      ),
    ]),

    div(
      {
        class: 'mb-4 text-[10px] font-bold uppercase tracking-widest text-[var(--c-dim)]',
      },
      ['Performance']
    ),
    div({ class: 'grid grid-cols-1 sm:grid-cols-2 gap-3' }, [
      TopicCard(
        'Benchmark',
        'Mount, patch, and shuffle large element counts with real timing metrics.',
        '/benchmark'
      ),
    ]),
  ])
