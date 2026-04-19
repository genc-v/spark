import { describe, it, expect, beforeEach } from 'vitest'
import { mountDOM } from '../mount-dom'
import { h, hString, hFragment, hComponent } from '../h'

let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
})

// cleanup after each test handled by happy-dom's reset between files

describe('mountDOM — text node', () => {
  it('appends a text node', () => {
    const vdom = hString('hello')
    mountDOM(vdom, container)
    expect(container.textContent).toBe('hello')
  })

  it('sets .el on the vnode', () => {
    const vdom = hString('hi')
    mountDOM(vdom, container)
    expect(vdom.el).toBeInstanceOf(Text)
  })
})

describe('mountDOM — element node', () => {
  it('creates the element with the right tag', () => {
    const vdom = h('span')
    mountDOM(vdom, container)
    expect(container.firstElementChild?.tagName).toBe('SPAN')
  })

  it('sets .el on the vnode', () => {
    const vdom = h('div')
    mountDOM(vdom, container)
    expect(vdom.el).toBeInstanceOf(HTMLElement)
  })

  it('attaches event listeners', () => {
    let clicked = false
    const vdom = h('button', { on: { click: () => (clicked = true) } })
    mountDOM(vdom, container)
    ;(vdom.el as HTMLElement).click()
    expect(clicked).toBe(true)
  })

  it('sets class from string', () => {
    const vdom = h('div', { class: 'foo bar' })
    mountDOM(vdom, container)
    expect((vdom.el as HTMLElement).className).toBe('foo bar')
  })

  it('sets class from array', () => {
    const vdom = h('div', { class: ['a', 'b'] })
    mountDOM(vdom, container)
    expect((vdom.el as HTMLElement).classList.contains('a')).toBe(true)
    expect((vdom.el as HTMLElement).classList.contains('b')).toBe(true)
  })

  it('sets style properties', () => {
    const vdom = h('div', { style: { color: 'red' } })
    mountDOM(vdom, container)
    expect((vdom.el as HTMLElement).style.color).toBe('red')
  })

  it('mounts children recursively', () => {
    const vdom = h('ul', {}, [h('li', {}, ['item'])])
    mountDOM(vdom, container)
    expect(container.querySelector('li')?.textContent).toBe('item')
  })

  it('inserts at specific index', () => {
    const existing = document.createElement('span')
    container.appendChild(existing)
    const vdom = h('div')
    mountDOM(vdom, container, 0)
    expect(container.firstElementChild?.tagName).toBe('DIV')
  })
})

describe('mountDOM — fragment node', () => {
  it('mounts fragment children into parent', () => {
    const vdom = hFragment([h('p'), h('p')])
    mountDOM(vdom, container)
    expect(container.querySelectorAll('p')).toHaveLength(2)
  })

  it('sets .el to the parent element', () => {
    const vdom = hFragment([hString('x')])
    mountDOM(vdom, container)
    expect(vdom.el).toBe(container)
  })
})

describe('mountDOM — component node', () => {
  it('calls the factory and mounts the result', () => {
    const factory = () => () => h('section')
    const vdom = hComponent(factory)
    mountDOM(vdom, container)
    expect(container.querySelector('section')).not.toBeNull()
  })

  it('stores the rendered vnode', () => {
    const factory = () => () => h('div')
    const vdom = hComponent(factory)
    mountDOM(vdom, container)
    expect(vdom.renderedVNode).toBeDefined()
  })
})
