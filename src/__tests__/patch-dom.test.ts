import { describe, it, expect, vi, beforeEach } from 'vitest'
import { patchDOM } from '../patch-dom'
import { mountDOM } from '../mount-dom'
import { h, hString, hFragment } from '../h'

let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
})

describe('patchDOM — same reference', () => {
  it('returns the same vnode and skips work', () => {
    const vdom = h('div')
    mountDOM(vdom, container)
    const result = patchDOM(vdom, vdom, container)
    expect(result).toBe(vdom)
  })
})

describe('patchDOM — text nodes', () => {
  it('updates changed text content', () => {
    const old = hString('hello')
    mountDOM(old, container)
    const next = hString('world')
    patchDOM(old, next, container)
    expect(container.textContent).toBe('world')
  })

  it('leaves unchanged text alone', () => {
    const old = hString('same')
    mountDOM(old, container)
    const next = hString('same')
    patchDOM(old, next, container)
    expect(container.textContent).toBe('same')
  })
})

describe('patchDOM — element replacement', () => {
  it('replaces element when tag changes', () => {
    const old = h('div')
    mountDOM(old, container)
    const next = h('span')
    patchDOM(old, next, container)
    expect(container.firstElementChild?.tagName).toBe('SPAN')
  })

  it('replaces element when key changes', () => {
    const old = h('div', { key: 'a' })
    mountDOM(old, container)
    const next = h('div', { key: 'b' })
    patchDOM(old, next, container)
    // new element should be mounted
    expect(container.firstElementChild).not.toBeNull()
  })
})

describe('patchDOM — element patching', () => {
  it('patches a changed attribute', () => {
    const old = h('input', { disabled: false })
    mountDOM(old, container)
    const next = h('input', { disabled: true })
    patchDOM(old, next, container)
    expect((next.el as HTMLInputElement).disabled).toBe(true)
  })

  it('patches added class', () => {
    const old = h('div', { class: 'a' })
    mountDOM(old, container)
    const next = h('div', { class: ['a', 'b'] })
    patchDOM(old, next, container)
    expect((next.el as HTMLElement).classList.contains('b')).toBe(true)
  })

  it('patches removed class', () => {
    const old = h('div', { class: ['a', 'b'] })
    mountDOM(old, container)
    const next = h('div', { class: 'a' })
    patchDOM(old, next, container)
    expect((next.el as HTMLElement).classList.contains('b')).toBe(false)
  })

  it('patches updated style', () => {
    const old = h('div', { style: { color: 'red' } })
    mountDOM(old, container)
    const next = h('div', { style: { color: 'blue' } })
    patchDOM(old, next, container)
    expect((next.el as HTMLElement).style.color).toBe('blue')
  })

  it('patches event listeners — replaces old with new', () => {
    const oldHandler = vi.fn()
    const newHandler = vi.fn()
    const old = h('button', { on: { click: oldHandler } })
    mountDOM(old, container)
    const next = h('button', { on: { click: newHandler } })
    patchDOM(old, next, container)
    ;(next.el as HTMLElement).click()
    expect(oldHandler).not.toHaveBeenCalled()
    expect(newHandler).toHaveBeenCalledTimes(1)
  })
})

describe('patchDOM — children', () => {
  it('adds a child', () => {
    const old = h('ul', {}, [h('li', {}, ['a'])])
    mountDOM(old, container)
    const next = h('ul', {}, [h('li', {}, ['a']), h('li', {}, ['b'])])
    patchDOM(old, next, container)
    expect(container.querySelectorAll('li')).toHaveLength(2)
  })

  it('removes a child', () => {
    const old = h('ul', {}, [h('li', {}, ['a']), h('li', {}, ['b'])])
    mountDOM(old, container)
    const next = h('ul', {}, [h('li', {}, ['a'])])
    patchDOM(old, next, container)
    expect(container.querySelectorAll('li')).toHaveLength(1)
  })

  it('patches text within a child', () => {
    const old = h('p', {}, ['hello'])
    mountDOM(old, container)
    const next = h('p', {}, ['world'])
    patchDOM(old, next, container)
    expect(container.querySelector('p')?.textContent).toBe('world')
  })

  it('handles keyed children reordering', () => {
    const old = h('ul', {}, [h('li', { key: 'a' }, ['a']), h('li', { key: 'b' }, ['b'])])
    mountDOM(old, container)
    const next = h('ul', {}, [h('li', { key: 'b' }, ['b']), h('li', { key: 'a' }, ['a'])])
    patchDOM(old, next, container)
    const items = container.querySelectorAll('li')
    expect(items[0].textContent).toBe('b')
    expect(items[1].textContent).toBe('a')
  })
})

describe('patchDOM — fragments', () => {
  it('patches children of a fragment', () => {
    const old = hFragment([hString('a'), hString('b')])
    mountDOM(old, container)
    const next = hFragment([hString('a'), hString('c')])
    patchDOM(old, next, container)
    expect(container.textContent).toBe('ac')
  })
})

describe('patchDOM — attribute removal', () => {
  it('removes attribute when new value is null', () => {
    const old = h('div', { 'data-x': 'val' })
    mountDOM(old, container)
    // null value triggers removeAttribute path
    const next = h('div', { 'data-x': null as unknown as string })
    patchDOM(old, next, container)
    expect((next.el as HTMLElement).hasAttribute('data-x')).toBe(false)
  })

  it('sets data- attributes via setAttribute', () => {
    const old = h('div')
    mountDOM(old, container)
    const next = h('div', { 'data-foo': 'bar' })
    patchDOM(old, next, container)
    expect((next.el as HTMLElement).getAttribute('data-foo')).toBe('bar')
  })

  it('removes a removed event listener', () => {
    const handler = vi.fn()
    const old = h('button', { on: { click: handler } })
    mountDOM(old, container)
    const next = h('button', {})
    patchDOM(old, next, container)
    ;(next.el as HTMLElement).click()
    expect(handler).not.toHaveBeenCalled()
  })
})
