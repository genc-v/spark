// mount-dom.ts -- Turn a virtual DOM tree into real DOM nodes
//
// This is the first render. Given a VNode tree, it creates actual
// HTML elements and inserts them into the page.
//
// After mounting, each VNode gets an `el` property pointing to its
// real DOM node. We need this reference later for patching and destroying.

import { DOM_TYPES } from './h'
import type { VNode, ElementNode, TextNode, FragmentNode, ComponentNode } from './h'

export function mountDOM(
  vdom: VNode,
  parentEl: HTMLElement,
  index?: number | null,
  state?: any,
  emit?: any
) {
  switch (vdom.type) {
    case DOM_TYPES.TEXT:
      createTextNode(vdom, parentEl, index)
      break
    case DOM_TYPES.ELEMENT:
      createElementNode(vdom, parentEl, index, state, emit)
      break
    case DOM_TYPES.FRAGMENT:
      createFragmentNodes(vdom, parentEl, index, state, emit)
      break
    case DOM_TYPES.COMPONENT:
      createComponentNode(vdom, parentEl, index, state, emit)
      break
  }
}

// ── Text nodes ──

function createTextNode(vdom: TextNode, parentEl: HTMLElement, index?: number | null) {
  const textNode = document.createTextNode(vdom.value)
  vdom.el = textNode
  insert(textNode, parentEl, index)
}

// ── Element nodes ──

function createElementNode(
  vdom: ElementNode,
  parentEl: HTMLElement,
  index?: number | null,
  state?: any,
  emit?: any
) {
  const { tag, props, children } = vdom
  const element = document.createElement(tag)

  // Split props into event listeners and regular attributes
  const { on: events, ...attrs } = props

  // Attach event listeners
  const listeners: Record<string, EventListener> = {}
  for (const [name, handler] of Object.entries(events ?? {})) {
    element.addEventListener(name, handler)
    listeners[name] = handler
  }
  vdom.listeners = listeners

  // Set attributes, classes, and styles
  setAttributes(element, attrs)

  // If rerenders are being visualized, flash newly created elements
  if (document.body.classList.contains('show-rerenders')) {
    element.classList.add('rerender-flash')
  }

  vdom.el = element

  // Recursively mount each child inside this element
  children.forEach((child) => mountDOM(child, element, null, state, emit))

  insert(element, parentEl, index)
}

// ── Fragment nodes ──

function createFragmentNodes(
  vdom: FragmentNode,
  parentEl: HTMLElement,
  index?: number | null,
  state?: any,
  emit?: any
) {
  vdom.el = parentEl
  vdom.children.forEach((child, i) =>
    mountDOM(child, parentEl, index != null ? index + i : null, state, emit)
  )
}

// ── Component nodes ──

function createComponentNode(
  vdom: ComponentNode,
  parentEl: HTMLElement,
  index?: number | null,
  state?: any,
  emit?: any
) {
  const renderFn = vdom.factory()
  vdom.renderFn = renderFn
  const childVdom = renderFn(state, emit, vdom.props)
  vdom.renderedVNode = childVdom
  mountDOM(childVdom, parentEl, index, state, emit)
  vdom.el = childVdom.el // pass the reference up
}

// ── Insert helper ──

function insert(el: Node, parentEl: HTMLElement, index?: number | null) {
  if (index == null) {
    parentEl.append(el)
    return
  }
  if (index < 0) {
    throw new Error(`Index must be a positive integer, got ${index}`)
  }
  const children = parentEl.childNodes
  if (index >= children.length) {
    parentEl.append(el)
  } else {
    parentEl.insertBefore(el, children[index])
  }
}

// ── Attributes ──
// Setting HTML attributes, classes, and styles on an element.

function setAttributes(el: HTMLElement, attrs: Record<string, unknown>) {
  const { class: className, style, ...otherAttrs } = attrs

  if (className) {
    el.className = ''
    if (typeof className === 'string') el.className = className
    if (Array.isArray(className)) el.classList.add(...className)
  }

  if (style) {
    for (const [prop, value] of Object.entries(style as Record<string, string>)) {
      ;(el.style as unknown as Record<string, string>)[prop] = value
    }
  }

  for (const [name, value] of Object.entries(otherAttrs)) {
    if (value == null) {
      el.removeAttribute(name)
    } else if (name.startsWith('data-')) {
      el.setAttribute(name, String(value))
    } else {
      ;(el as unknown as Record<string, unknown>)[name] = value
    }
  }
}
