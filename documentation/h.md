# Virtual DOM — `h.ts`

The virtual DOM is a plain JavaScript tree that describes what the HTML should look like. Instead of touching `document` directly, you build this tree and the framework figures out the minimal set of real DOM changes needed. `h.ts` defines the four node types and the functions to create them.

---

## Node types

Every node in the tree is one of four shapes, discriminated by `type`.

```ts
const DOM_TYPES = {
  TEXT: 'text',
  ELEMENT: 'element',
  FRAGMENT: 'fragment',
  COMPONENT: 'component',
}
```

### `TextNode`

Represents a plain text string — the leaf of the tree.

```ts
interface TextNode {
  type: 'text'
  value: string
  el?: Text // set after mounting — points to the real DOM Text node
}
```

### `ElementNode`

Represents an HTML element (`<div>`, `<button>`, `<input>`, etc.).

```ts
interface ElementNode {
  type: 'element'
  tag: string
  props: ElementProps
  children: VNode[]
  el?: HTMLElement // set after mounting
  listeners?: Record<string, EventListener> // attached event handlers
}
```

`ElementProps` is everything you can pass to an element:

```ts
interface ElementProps {
  key?: string | number // identity hint for the keyed diff path
  class?: string | string[]
  style?: Record<string, string>
  on?: Record<string, EventListener> // event listeners
  [key: string]: unknown // any other HTML attribute
}
```

### `FragmentNode`

A group of nodes with no wrapper element. Useful for returning multiple siblings without adding an extra `<div>`.

```ts
interface FragmentNode {
  type: 'fragment'
  children: VNode[]
  el?: HTMLElement // points to the parent element, not a real fragment
}
```

### `ComponentNode`

A component instance. The `factory` is called once on mount and returns a render function that is reused on every subsequent update.

```ts
interface ComponentNode {
  type: 'component'
  key: string // used to match old vs new node during patching
  factory: Function // () => (state, emit, props) => VNode
  props?: any
  children?: VNode[] // unused by the framework; available for components that slot children
  renderFn?: Function // cached render function, set after first mount
  renderedVNode?: VNode // the VNode tree the component produced
  el?: Node
}
```

---

## Constructors

### `hString(str)`

Creates a `TextNode`.

```ts
hString('hello') // { type: "text", value: "hello" }
```

Normally you don't call this directly — the other constructors convert raw strings automatically.

### `h(tag, props?, children?)`

Creates an `ElementNode`.

```ts
h('div', { class: 'box' }, [
  h('span', {}, ['hello']),
  'world', // strings are converted to TextNodes automatically
])
```

`null` and `undefined` children are filtered out, so conditional rendering works cleanly:

```ts
h('ul', {}, [isLoggedIn ? h('li', {}, ['Profile']) : null, h('li', {}, ['Home'])])
```

### `hFragment(children)`

Creates a `FragmentNode` — multiple nodes without a wrapper.

```ts
hFragment([h('h1', {}, ['Title']), h('p', {}, ['Body'])])
```

### `hComponent(keyOrFactory, factoryOrProps?, props?)`

Creates a `ComponentNode`. Supports two call signatures:

**With an explicit string key** — the key is stable regardless of render order:

```ts
hComponent('my-counter', createCounter, { initialValue: 0 })
// key = "my-counter"
```

**With an auto-generated key** — the key is based on position in the render tree (incremented counter, reset before each render):

```ts
hComponent(createCounter, { initialValue: 0 })
// key = "__c_0", "__c_1", etc.
```

Use an explicit key when you need the component's local state to survive across re-renders even if other components are added or removed around it.

---

## `extractChildren(vdom)`

Flattens fragments out of a node's children list. Because the real DOM has no concept of fragments, this is used during reconciliation to get a flat list of concrete children to diff.

```ts
// Given:
//   div
//     fragment
//       span
//       span
//     p
//
// extractChildren returns: [span, span, p]
```

---

## Internal helpers

### `withoutNulls`

Filters `null` and `undefined` out of a children array. Used by `h` and `hFragment` so conditional expressions like `condition ? node : null` work.

### `mapTextNodes`

Converts raw strings in a children array to `TextNode`s so everything in `children[]` is a `VNode`.

---

## `resetComponentIds()`

Resets the auto-key counter to `0`. Called by `createApp` before every render so auto-keyed components get the same key each time they appear at the same position in the tree.

---

## Flow

VNodes are created in the view function and consumed by `mountDOM` / `patchDOM`. They are never read by application code after creation.

```
view(state, emit)                          ← called by createApp on every render
  │
  ├─ h("div", { class: "box" }, [...])
  │    └─ withoutNulls([...])              ← drop null/undefined children
  │    └─ mapTextNodes([...])              ← convert "string" → TextNode
  │    └─ returns ElementNode { tag, props, children }
  │
  ├─ hString("hello")
  │    └─ returns TextNode { value }
  │
  ├─ hFragment([...])
  │    └─ withoutNulls + mapTextNodes
  │    └─ returns FragmentNode { children }
  │
  └─ hComponent(factory, props)
       └─ returns ComponentNode { key: "__c_0", factory, props }

  ↓
returned VNode tree passed to:
  mountDOM(vdom, parentEl)                 ← first render  [mount-dom.ts]
  patchDOM(oldVdom, newVdom, parentEl)     ← every update  [patch-dom.ts]
```

`h.ts` only creates data structures. Nothing in `h.ts` touches the real DOM.
