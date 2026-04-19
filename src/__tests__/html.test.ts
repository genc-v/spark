import { describe, it, expect, beforeEach } from 'vitest'
import { html } from '../html'
import { DOM_TYPES, resetComponentIds } from '../h'

beforeEach(() => resetComponentIds())

describe('html tag proxy', () => {
  it('creates an element with no args', () => {
    const node = html.div()
    expect(node.type).toBe(DOM_TYPES.ELEMENT)
    expect('tag' in node && node.tag).toBe('div')
  })

  it('creates element with children array only', () => {
    const node = html.p(['hello'])
    expect('children' in node && node.children).toHaveLength(1)
  })

  it('creates element with props only', () => {
    const node = html.input({ type: 'text' })
    expect('props' in node && (node as { props: { type: string } }).props.type).toBe('text')
  })

  it('creates element with props and children', () => {
    const node = html.div({ class: 'box' }, ['content'])
    expect('props' in node && (node as { props: { class: string } }).props.class).toBe('box')
    expect('children' in node && node.children).toHaveLength(1)
  })

  it('works for any tag name', () => {
    const section = html.section()
    const article = html.article()
    expect('tag' in section && section.tag).toBe('section')
    expect('tag' in article && article.tag).toBe('article')
  })
})

describe('html.fragment', () => {
  it('creates a fragment', () => {
    const frag = html.fragment(html.div(), html.span())
    expect(frag.type).toBe(DOM_TYPES.FRAGMENT)
    expect(frag.children).toHaveLength(2)
  })

  it('handles no children', () => {
    const frag = html.fragment()
    expect(frag.children).toHaveLength(0)
  })
})

describe('html.text', () => {
  it('creates a text node', () => {
    const node = html.text('hello')
    expect(node.type).toBe(DOM_TYPES.TEXT)
    expect('value' in node && node.value).toBe('hello')
  })
})

describe('html.component', () => {
  it('creates a component with auto key', () => {
    const factory = () => () => html.div()
    const node = html.component(factory)
    expect(node.type).toBe(DOM_TYPES.COMPONENT)
    expect(node.key).toBe('__c_0')
  })

  it('creates a component with explicit key', () => {
    const factory = () => () => html.div()
    const node = html.component('my-comp', factory, { x: 1 })
    expect(node.key).toBe('my-comp')
    expect(node.props).toEqual({ x: 1 })
  })
})
