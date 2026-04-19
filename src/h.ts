// h.ts -- Virtual DOM node constructors
//
// The virtual DOM is a plain JS tree that describes what the HTML should look like.
// Instead of touching the real DOM directly, you build this tree,
// and the framework figures out how to update the page efficiently.
//
// Three kinds of nodes:
//   TextNode     -- just text, like "hello"
//   ElementNode  -- an HTML tag like <div>, <button>, <input>
//   FragmentNode -- a list of nodes with no wrapper element

// The three kinds of virtual DOM nodes
export const DOM_TYPES = {
  TEXT: 'text',
  ELEMENT: 'element',
  FRAGMENT: 'fragment',
  COMPONENT: 'component',
} as const

// ── Types ──

export interface TextNode {
  type: typeof DOM_TYPES.TEXT
  value: string
  el?: Text // reference to the real DOM text node (set after mounting)
}

export interface FragmentNode {
  type: typeof DOM_TYPES.FRAGMENT
  children: VNode[]
  el?: HTMLElement // points to the parent element (not a real fragment)
}

export type EventHandlers = Record<string, EventListener>

export interface ElementProps {
  key?: string | number
  class?: string | string[]
  style?: Record<string, string>
  on?: EventHandlers // event listeners like { click: handler }
  [key: string]: unknown // any other HTML attribute
}

export interface ElementNode {
  type: typeof DOM_TYPES.ELEMENT
  tag: string
  props: ElementProps
  children: VNode[]
  el?: HTMLElement // reference to the real DOM element (set after mounting)
  listeners?: Record<string, EventListener> // the actual listeners attached to the DOM
}

export interface ComponentNode {
  type: typeof DOM_TYPES.COMPONENT
  key: string
  factory: Function // The closure factory (e.g. createCounter)
  props?: any
  renderFn?: Function // cached render function, returned from factory
  renderedVNode?: VNode // the resulting tree from the component
  el?: Node // reference to the actual DOM node it rendered
  children?: VNode[]
}

// A VNode is any of the four
export type VNode = TextNode | ElementNode | FragmentNode | ComponentNode

// ── Constructors ──

let componentIdCounter = 0

export function resetComponentIds() {
  componentIdCounter = 0
}

// Create a component node
export function hComponent(
  keyOrFactory: string | Function,
  factoryOrProps?: Function | any,
  props: any = {}
): ComponentNode {
  if (typeof keyOrFactory === 'string') {
    return {
      type: DOM_TYPES.COMPONENT,
      key: keyOrFactory,
      factory: factoryOrProps as Function,
      props,
    }
  } else {
    return {
      type: DOM_TYPES.COMPONENT,
      key: `__c_${componentIdCounter++}`,
      factory: keyOrFactory as Function,
      props: factoryOrProps || {},
    }
  }
}

// Create a text node
export function hString(str: string): TextNode {
  return { type: DOM_TYPES.TEXT, value: str }
}

// Create a fragment (group of nodes without a wrapper)
export function hFragment(vNodes: (VNode | string | null | undefined)[]): FragmentNode {
  return {
    type: DOM_TYPES.FRAGMENT,
    children: mapTextNodes(withoutNulls(vNodes)),
  }
}

// Create an element node
//   h("div", { class: "box" }, ["hello", h("span", {}, ["world"])])
export function h(
  tag: string,
  props: ElementProps = {},
  children: (VNode | string | null | undefined)[] = []
): ElementNode {
  return {
    tag,
    props,
    children: mapTextNodes(withoutNulls(children)),
    type: DOM_TYPES.ELEMENT,
  }
}

// ── Internal helpers ──

// Drop nulls/undefineds from children (used for conditional rendering)
function withoutNulls<T>(arr: (T | null | undefined)[]): T[] {
  return arr.filter((item): item is T => item != null)
}

// Turn raw strings into TextNodes so everything in children[] is a VNode
function mapTextNodes(children: (VNode | string)[]): VNode[] {
  return children.map((child) => (typeof child === 'string' ? hString(child) : child))
}

// Flatten fragments: pull their children up into the parent's list.
// The real DOM has no concept of fragments, so we need to unwrap them
// before comparing children during reconciliation.
export function extractChildren(vdom: VNode): VNode[] {
  if (!('children' in vdom) || vdom.children == null) return []

  const children: VNode[] = []
  for (const child of vdom.children) {
    if (child.type === DOM_TYPES.FRAGMENT) {
      children.push(...extractChildren(child))
    } else {
      children.push(child)
    }
  }
  return children
}
