# Virtual DOM

The virtual DOM is a plain JavaScript object tree that describes what the HTML should look like. Instead of touching `document` directly, you build this tree and the framework figures out the minimal set of real DOM changes needed. `src/h.ts` defines the four node types and the functions that create them. **Nothing in this file touches the real DOM.**

## DOM_TYPES

A constant object used as a discriminant for every VNode. TypeScript uses the literal string values to narrow the union type in switch statements.

```ts
export const DOM_TYPES = {
  TEXT: 'text',
  ELEMENT: 'element',
  FRAGMENT: 'fragment',
  COMPONENT: 'component',
} as const
```

When you check `vdom.type === DOM_TYPES.ELEMENT`, TypeScript narrows `vdom` to `ElementNode`. This is what makes the `switch` in `mountDOM`, `patchDOM`, and `destroyDOM` type-safe.

---

## Node Types

Every node in the tree is one of four shapes.

### TextNode

The leaf of the tree. Represents a plain text string — the equivalent of `document.createTextNode()`.

```ts
interface TextNode {
  type: 'text'
  value: string
  el?: Text // reference to the real DOM Text node, set after mounting
}
```

`el` starts as `undefined`. `mountDOM` sets it after calling `document.createTextNode(vdom.value)`. `patchDOM` uses it to update `nodeValue` in-place when the text changes.

```ts
// Created automatically when you pass a string as a child:
h('p', {}, ['hello'])
// children[0] = { type: "text", value: "hello" }

// Or directly:
hString('hello') // { type: "text", value: "hello" }
```

### ElementNode

Represents an HTML element. `tag` is the tag name, `props` holds everything you'd pass as attributes or event handlers, `children` is a flat array of VNodes.

```ts
interface ElementProps {
  class?: string | string[] // "foo bar" or ["foo", "bar"]
  style?: Record<string, string> // { color: "red", fontSize: "14px" }
  on?: Record<string, EventListener> // { click: handler, input: handler }
  [key: string]: unknown // any HTML attribute: href, value, disabled
}

interface ElementNode {
  type: 'element'
  tag: string // "div", "span", "button", "input", etc.
  props: ElementProps
  children: VNode[]
  el?: HTMLElement // real DOM node, set by mountDOM
  listeners?: Record<string, EventListener> // attached event handlers (for cleanup)
}
```

The `listeners` field is distinct from `props.on`. `props.on` is the user-supplied handler map from the view. `listeners` is what was actually attached to the DOM — `mountDOM` populates it and `destroyDOM` uses it to call `removeEventListener` with the exact same function references.

```ts
h(
  'button',
  {
    class: ['btn', 'btn-primary'],
    on: { click: () => console.log('clicked') },
    disabled: false,
  },
  ['Click me']
)
```

### FragmentNode

A group of nodes with no wrapper element. Useful for returning multiple siblings from a component or view. The framework has no concept of a real `DocumentFragment` at the VNode level — `el` points to the parent element, and children are inserted directly into it.

```ts
interface FragmentNode {
  type: 'fragment'
  children: VNode[]
  el?: HTMLElement // the parent element — NOT a DocumentFragment
}
```

> [!NOTE]
> `FragmentNode.el` points to the parent element, not a real `DocumentFragment`. Fragments exist only in the virtual tree — the real DOM sees the children as direct siblings with no wrapper.

```ts
hFragment([h('dt', {}, ['Key']), h('dd', {}, ['Value'])])
// Both dt and dd are inserted directly into the parent.
// No extra wrapper div is created.
```

### ComponentNode

A component instance. `factory` is a closure factory that runs exactly once on first mount and returns a render function. The render function is called on every subsequent update.

```ts
interface ComponentNode {
  type: 'component'
  key: string // used to match old vs new during patching
  factory: Function // () => (state, emit, props) => VNode
  props?: any
  renderFn?: Function // cached render function, set after first mount
  renderedVNode?: VNode // the VNode tree the component last produced
  el?: Node // reference to the root DOM node it rendered
}
```

The `key` is critical: `patchDOM` uses it to decide whether an old and new ComponentNode are "the same" and can be reused. If keys match, the cached `renderFn` is transferred and called with new props. If keys differ, the old component is destroyed and a new one is created.

---

## Constructor Functions

### h(tag, props?, children?)

Creates an `ElementNode`. Internally calls `withoutNulls` to drop null/undefined children, then `mapTextNodes` to convert string children to `TextNode`s.

```ts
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
```

```ts
// Null children are dropped — conditional rendering works naturally:
h('ul', { class: 'list' }, [
  h('li', {}, ['always here']),
  isLoggedIn ? h('li', {}, ['Profile']) : null, // null → dropped
  'raw string', // auto-converted to TextNode
])
```

### hString(str)

Creates a `TextNode`. You almost never call this directly — `h()` and `hFragment()` convert raw strings automatically via `mapTextNodes`.

```ts
export function hString(str: string): TextNode {
  return { type: DOM_TYPES.TEXT, value: str }
}
```

### hFragment(children)

Creates a `FragmentNode`. Filters nulls and converts strings, same as `h()`.

```ts
export function hFragment(vNodes: (VNode | string | null | undefined)[]): FragmentNode {
  return {
    type: DOM_TYPES.FRAGMENT,
    children: mapTextNodes(withoutNulls(vNodes)),
  }
}
```

### hComponent(keyOrFactory, factoryOrProps?, props?)

Creates a `ComponentNode`. Supports two call signatures:

```ts
// Auto-generated key (based on position in render tree, reset each render):
hComponent(createCounter, { initialValue: 0 })
// → { type: "component", key: "__c_0", factory: createCounter, props: { initialValue: 0 } }

// Explicit string key (stable across re-renders regardless of position):
hComponent('my-counter', createCounter, { initialValue: 0 })
// → { type: "component", key: "my-counter", factory: createCounter, props: { initialValue: 0 } }
```

Use an explicit key when the component has local state that must survive even if other components are added or removed around it. Without a stable key, a component added above it in the tree will shift the auto-key counter and cause the component to be destroyed and remounted.

```ts
export function hComponent(
  keyOrFactory: string | Function,
  factoryOrProps?: Function | any,
  props: any = {}
): ComponentNode {
  if (typeof keyOrFactory === 'string') {
    // Explicit key signature: hComponent("key", factory, props)
    return {
      type: DOM_TYPES.COMPONENT,
      key: keyOrFactory,
      factory: factoryOrProps as Function,
      props,
    }
  } else {
    // Auto-key signature: hComponent(factory, props)
    return {
      type: DOM_TYPES.COMPONENT,
      key: `__c_${componentIdCounter++}`,
      factory: keyOrFactory as Function,
      props: factoryOrProps || {},
    }
  }
}
```

---

## Internal Helpers

### withoutNulls

Filters `null` and `undefined` from a children array. This is what makes `condition ? node : null` work cleanly — the null just disappears before the array is stored on the VNode.

```ts
function withoutNulls<T>(arr: (T | null | undefined)[]): T[] {
  return arr.filter((item): item is T => item != null)
}
```

### mapTextNodes

Converts raw strings in a children array to `TextNode`s so that `children[]` always contains `VNode`s — never plain strings. Called by both `h()` and `hFragment()`.

```ts
function mapTextNodes(children: (VNode | string)[]): VNode[] {
  return children.map((child) => (typeof child === 'string' ? hString(child) : child))
}
```

### extractChildren

Flattens fragments out of a node's children list. The real DOM has no concept of fragments, so during reconciliation `patchChildren` calls `extractChildren` on both old and new VNodes to get a flat list of concrete children to diff.

```ts
export function extractChildren(vdom: VNode): VNode[] {
  if (!('children' in vdom) || vdom.children == null) return []

  const children: VNode[] = []
  for (const child of vdom.children) {
    if (child.type === DOM_TYPES.FRAGMENT) {
      children.push(...extractChildren(child)) // recurse into nested fragments
    } else {
      children.push(child)
    }
  }
  return children
}
```

```ts
// Given this VNode tree:
//   div
//     fragment
//       span "a"
//       span "b"
//     p "c"
//
// extractChildren(div) returns: [span "a", span "b", p "c"]
// The fragment is unwrapped — its children are lifted up into the list.
```

### resetComponentIds

Resets the auto-key counter to `0`. Called by `createApp` at the start of **every** render cycle — both initial mount and every subsequent update. This ensures auto-keyed components get the same `__c_N` key each time they appear at the same position in the tree.

```ts
let componentIdCounter = 0

export function resetComponentIds() {
  componentIdCounter = 0
}

// In createApp:
function renderApp() {
  resetComponentIds() // ← counter reset to 0 before every view() call
  const newVdom = view(state) // each hComponent() gets __c_0, __c_1, etc. in order
  vdom = patchDOM(vdom, newVdom)
}
```

If `resetComponentIds` were not called, the counter would keep incrementing across renders and `patchDOM` would never find a matching key for any component — every component would be destroyed and remounted on every render.

---

## Data Flow

VNodes are created in the view function and consumed by `mountDOM` or `patchDOM`. Application code never reads them after creation.

```
view(state, emit)                     ← called by createApp every render
  │
  ├─ h("div", props, [...])
  │    withoutNulls([...])             drop null/undefined children
  │    mapTextNodes([...])             convert "string" → TextNode
  │    → ElementNode { tag, props, children }
  │
  ├─ hString("hello")
  │    → TextNode { value: "hello" }
  │
  ├─ hFragment([...])
  │    → FragmentNode { children }
  │
  └─ hComponent(factory, props)
       → ComponentNode { key: "__c_0", factory, props }

       ↓ passed to one of:

mountDOM(vdom, parentEl)               first render → creates real DOM
patchDOM(oldVdom, newVdom, parentEl)   updates → diffs and patches
```
