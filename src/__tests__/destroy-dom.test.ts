import { describe, it, expect, vi, beforeEach } from 'vitest'
import { destroyDOM } from '../destroy-dom'
import { mountDOM } from '../mount-dom'
import { h, hString, hFragment, hComponent } from '../h'

let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
})

describe('destroyDOM — text node', () => {
  it('removes the text node from the DOM', () => {
    const vdom = hString('bye')
    mountDOM(vdom, container)
    expect(container.textContent).toBe('bye')
    destroyDOM(vdom)
    expect(container.textContent).toBe('')
  })

  it('deletes .el from the vnode', () => {
    const vdom = hString('x')
    mountDOM(vdom, container)
    destroyDOM(vdom)
    expect(vdom.el).toBeUndefined()
  })
})

describe('destroyDOM — element node', () => {
  it('removes the element from the DOM', () => {
    const vdom = h('div')
    mountDOM(vdom, container)
    expect(container.querySelector('div')).not.toBeNull()
    destroyDOM(vdom)
    expect(container.querySelector('div')).toBeNull()
  })

  it('removes event listeners', () => {
    const handler = vi.fn()
    const vdom = h('button', { on: { click: handler } })
    mountDOM(vdom, container)
    destroyDOM(vdom)
    // el is gone but we can verify listeners were cleaned (vdom.listeners removed)
    expect(vdom.listeners).toBeUndefined()
  })

  it('destroys children recursively', () => {
    const child = h('span', {}, ['inner'])
    const parent = h('div', {}, [child])
    mountDOM(parent, container)
    destroyDOM(parent)
    expect(child.el).toBeUndefined()
  })
})

describe('destroyDOM — fragment node', () => {
  it('destroys all fragment children', () => {
    const a = h('p')
    const b = h('p')
    const frag = hFragment([a, b])
    mountDOM(frag, container)
    expect(container.querySelectorAll('p')).toHaveLength(2)
    destroyDOM(frag)
    expect(container.querySelectorAll('p')).toHaveLength(0)
  })
})

describe('destroyDOM — component node', () => {
  it('destroys the rendered vnode', () => {
    const factory = () => () => h('section')
    const vdom = hComponent(factory)
    mountDOM(vdom, container)
    const rendered = vdom.renderedVNode!
    destroyDOM(vdom)
    expect(rendered.el).toBeUndefined()
    expect(vdom.renderedVNode).toBeUndefined()
  })
})
