// destroy-dom.ts -- Remove real DOM nodes created by mountDOM
//
// Walks the virtual DOM tree and removes each node from the page.
// Also cleans up event listeners to avoid memory leaks.

import { DOM_TYPES } from './h'
import type { VNode, TextNode, ElementNode, FragmentNode, ComponentNode } from './h'

export function destroyDOM(vdom: VNode) {
  switch (vdom.type) {
    case DOM_TYPES.TEXT:
      removeTextNode(vdom)
      break
    case DOM_TYPES.ELEMENT:
      removeElementNode(vdom)
      break
    case DOM_TYPES.FRAGMENT:
      removeFragmentNodes(vdom)
      break
    case DOM_TYPES.COMPONENT:
      removeComponentNode(vdom)
      break
  }
  delete vdom.el
}

// Text: just remove it from the page
function removeTextNode(vdom: TextNode) {
  vdom.el?.remove()
}

// Element: remove from page, destroy children, clean up listeners
function removeElementNode(vdom: ElementNode) {
  const { el, children, listeners } = vdom
  el?.remove()
  children.forEach(destroyDOM)
  if (listeners) {
    for (const [name, handler] of Object.entries(listeners)) {
      el!.removeEventListener(name, handler)
    }
    delete vdom.listeners
  }
}

// Fragment: just destroy each child (don't remove the parent element!)
function removeFragmentNodes(vdom: FragmentNode) {
  vdom.children.forEach(destroyDOM)
}

// Component: destroy the rendered tree
function removeComponentNode(vdom: ComponentNode) {
  if (vdom.renderedVNode) {
    destroyDOM(vdom.renderedVNode)
  }
  delete vdom.renderFn
  delete vdom.renderedVNode
}
