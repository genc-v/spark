import { describe, it, expect, beforeEach } from 'vitest'
import {
  h,
  hString,
  hFragment,
  hComponent,
  extractChildren,
  resetComponentIds,
  DOM_TYPES,
} from '../h'

describe('hString', () => {
  it('creates a text node', () => {
    const node = hString('hello')
    expect(node.type).toBe(DOM_TYPES.TEXT)
    expect(node.value).toBe('hello')
  })
})

describe('h', () => {
  it('creates an element node with defaults', () => {
    const node = h('div')
    expect(node.type).toBe(DOM_TYPES.ELEMENT)
    expect(node.tag).toBe('div')
    expect(node.props).toEqual({})
    expect(node.children).toEqual([])
  })

  it('passes props through', () => {
    const node = h('input', { type: 'text', disabled: true })
    expect(node.props.type).toBe('text')
    expect(node.props.disabled).toBe(true)
  })

  it('converts string children to text nodes', () => {
    const node = h('p', {}, ['hello'])
    expect(node.children).toHaveLength(1)
    expect(node.children[0].type).toBe(DOM_TYPES.TEXT)
    expect((node.children[0] as ReturnType<typeof hString>).value).toBe('hello')
  })

  it('filters out null and undefined children', () => {
    const node = h('div', {}, [null, 'a', undefined, 'b'])
    expect(node.children).toHaveLength(2)
  })

  it('keeps VNode children as-is', () => {
    const child = h('span', {}, ['inner'])
    const node = h('div', {}, [child])
    expect(node.children[0]).toBe(child)
  })
})

describe('hFragment', () => {
  it('creates a fragment node', () => {
    const node = hFragment([h('div'), h('span')])
    expect(node.type).toBe(DOM_TYPES.FRAGMENT)
    expect(node.children).toHaveLength(2)
  })

  it('filters nulls in fragment children', () => {
    const node = hFragment([null, h('div'), undefined])
    expect(node.children).toHaveLength(1)
  })

  it('converts strings to text nodes inside fragment', () => {
    const node = hFragment(['hello'])
    expect(node.children[0].type).toBe(DOM_TYPES.TEXT)
  })
})

describe('hComponent', () => {
  beforeEach(() => resetComponentIds())

  it('creates component with explicit key', () => {
    const factory = () => () => h('div')
    const node = hComponent('my-key', factory, { x: 1 })
    expect(node.type).toBe(DOM_TYPES.COMPONENT)
    expect(node.key).toBe('my-key')
    expect(node.factory).toBe(factory)
    expect(node.props).toEqual({ x: 1 })
  })

  it('auto-generates keys when no explicit key given', () => {
    const factory = () => () => h('div')
    const a = hComponent(factory)
    const b = hComponent(factory)
    expect(a.key).toBe('__c_0')
    expect(b.key).toBe('__c_1')
  })

  it('defaults props to empty object when omitted', () => {
    const factory = () => () => h('div')
    const node = hComponent(factory)
    expect(node.props).toEqual({})
  })
})

describe('extractChildren', () => {
  it('returns empty array for text nodes', () => {
    expect(extractChildren(hString('hi'))).toEqual([])
  })

  it('returns direct children of an element', () => {
    const child = h('span')
    const parent = h('div', {}, [child])
    expect(extractChildren(parent)).toEqual([child])
  })

  it('flattens nested fragments', () => {
    const a = h('a')
    const b = h('b')
    const frag = hFragment([a, hFragment([b])])
    const parent = h('div', {}, [frag])
    const result = extractChildren(parent)
    expect(result).toHaveLength(2)
    expect(result[0]).toBe(a)
    expect(result[1]).toBe(b)
  })
})
