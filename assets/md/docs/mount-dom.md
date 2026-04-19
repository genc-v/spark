# Mount DOM

`src/mount-dom.ts` handles the **first render**. Given a VNode tree, it creates real HTML elements and inserts them into the page. After mounting, each VNode has an `el` property pointing to its real DOM node — that reference is critical for patching and destroying later.

## mountDOM(vdom, parentEl, index?, state?, emit?)

The top-level dispatcher. It inspects `vdom.type` and calls the appropriate creator function.

```ts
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
```

`index` controls where the node is inserted in the parent's child list. `null` means append at the end. `state` and `emit` are passed down so that components and event handlers have access to the application state.

---

## createTextNode

Creates a real `Text` node and inserts it.

```ts
function createTextNode(vdom: TextNode, parentEl: HTMLElement, index?: number | null) {
  const textNode = document.createTextNode(vdom.value)
  vdom.el = textNode // store reference for later patching
  insert(textNode, parentEl, index)
}
```

`vdom.el` is assigned to the real `Text` object. `patchDOM` later updates `textNode.nodeValue` in-place when the value changes, avoiding a DOM replacement.

---

## createElementNode

Creates a real HTML element, attaches events, sets attributes, recursively mounts children, and inserts into the parent.

```ts
function createElementNode(vdom, parentEl, index?, state?, emit?) {
  const { tag, props, children } = vdom
  const element = document.createElement(tag)

  // 1. Split out event listeners from other props
  const { on: events, ...attrs } = props

  // 2. Attach event listeners and record them for later cleanup
  const listeners: Record<string, EventListener> = {}
  for (const [name, handler] of Object.entries(events ?? {})) {
    element.addEventListener(name, handler)
    listeners[name] = handler
  }
  vdom.listeners = listeners // stored so destroyDOM can remove them

  // 3. Set attributes, class, style
  setAttributes(element, attrs)

  // 4. Optionally flash for the rerender visualizer
  if (document.body.classList.contains('show-rerenders')) {
    element.classList.add('rerender-flash')
  }

  vdom.el = element

  // 5. Recursively mount each child inside this element
  children.forEach((child) => mountDOM(child, element, null, state, emit))

  // 6. Insert into parent
  insert(element, parentEl, index)
}
```

### Why listeners are stored separately

`props.on` is the handler map from the view function — it's re-created on every render (the functions are new closures each time). `vdom.listeners` stores the **exact function references** that were passed to `addEventListener`. `destroyDOM` calls `removeEventListener` with these exact references; if you passed a different reference, the browser would silently fail to remove the listener, causing a memory leak and stacked handlers.

---

## createFragmentNodes

Fragments don't create a new DOM element — they insert their children directly into the parent.

```ts
function createFragmentNodes(vdom, parentEl, index?, state?, emit?) {
  vdom.el = parentEl // fragment "owns" the parent element
  vdom.children.forEach((child, i) =>
    mountDOM(child, parentEl, index != null ? index + i : null, state, emit)
  )
}
```

When `index` is provided (fragment is being inserted at a specific position), each child gets `index + i` to maintain correct sibling ordering. When `index` is null, all children are appended.

> [!NOTE]
> `vdom.el` is set to `parentEl` — not a real DOM node. This is used by `patchDOM` to find the parent when patching a fragment's children.

---

## createComponentNode

Calls the factory once to get the render function, calls the render function to get the VNode tree, mounts that tree, and caches references.

```ts
function createComponentNode(vdom, parentEl, index?, state?, emit?) {
  const renderFn = vdom.factory() // factory runs ONCE — sets up closure/local state
  vdom.renderFn = renderFn // cache for re-use on every future update

  const childVdom = renderFn(state, emit, vdom.props) // first render of component
  vdom.renderedVNode = childVdom // cache the rendered tree for patching

  mountDOM(childVdom, parentEl, index, state, emit)

  vdom.el = childVdom.el // pass the root DOM reference up to the component node
}
```

The critical invariant: **the factory runs exactly once**. Everything in the factory body (scroll listeners, local variables, reactive vars) is set up once. On every subsequent render, only the returned `renderFn` is called — the factory closure is reused.

```ts
// Example component factory:
function createHeader() {
  let menuOpen = false;              // local state — lives in closure forever
  const scrolled = createVar(false); // reactive variable

  window.addEventListener("scroll", () => {
    scrolled.value = window.scrollY > 20; // triggers re-render via scheduleRender
  }, { passive: true });

  // This render function is cached and called on every update:
  return (_state, _emit, _props) =>
    html.fragment(
      nav({ class: scrolled.value ? "shadow-md" : "" }, [...]),
      menuOpen ? div({ class: "mobile-menu" }, [...]) : null,
    );
}
```

---

## setAttributes

Sets HTML attributes, CSS classes, and inline styles on an element.

```ts
function setAttributes(el: HTMLElement, attrs: Record<string, unknown>) {
  const { class: className, style, ...otherAttrs } = attrs

  // class: accept string or string[]
  if (className) {
    el.className = ''
    if (typeof className === 'string') el.className = className
    if (Array.isArray(className)) el.classList.add(...className)
  }

  // style: set each property directly on el.style
  if (style) {
    for (const [prop, value] of Object.entries(style as Record<string, string>)) {
      ;(el.style as any)[prop] = value
    }
  }

  // everything else: direct property assignment for most attrs,
  // setAttribute for data-* attrs, removeAttribute for null values
  for (const [name, value] of Object.entries(otherAttrs)) {
    if (value == null) {
      el.removeAttribute(name)
    } else if (name.startsWith('data-')) {
      el.setAttribute(name, String(value))
    } else {
      ;(el as any)[name] = value // e.g. el.value = "...", el.disabled = true
    }
  }
}
```

> [!IMPORTANT]
> Most attributes are set via **direct property assignment** (`el.value = x`), not `setAttribute`. This matters for form elements: `input.value = "hello"` updates the current value, while `input.setAttribute("value", "hello")` only sets the default value HTML attribute. `data-*` attributes are the exception — they're always set via `setAttribute` since there's no matching DOM property.

---

## insert

Inserts a real DOM node at a specific index in the parent's child list.

```ts
function insert(el: Node, parentEl: HTMLElement, index?: number | null) {
  if (index == null) {
    parentEl.append(el) // no index → append at end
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
```

`insertBefore(el, children[index])` places `el` before the node currently at `index`. If `index >= children.length`, it falls back to `append`. This handles the common case where you're inserting a new node at the end of a list.

---

## Rerender Debug Mode

When `document.body.classList.contains("show-rerenders")` is true, `createElementNode` adds `"rerender-flash"` to newly created elements. This triggers the yellow pulse animation defined in `index.html`. Add `show-rerenders` to `document.body` in DevTools to see which parts of the DOM are being created vs patched.

---

## Full Mount Flow

```
mountDOM(vdom, parentEl)
  │
  ├─ TEXT      → createTextNode
  │               document.createTextNode(value)
  │               vdom.el = textNode
  │               insert(textNode, parentEl, index)
  │
  ├─ ELEMENT   → createElementNode
  │               document.createElement(tag)
  │               addEventListener for each on.* handler  → vdom.listeners
  │               setAttributes(element, attrs)
  │               vdom.el = element
  │               forEach child → mountDOM(child, element)  ← recurse
  │               insert(element, parentEl, index)
  │
  ├─ FRAGMENT  → createFragmentNodes
  │               vdom.el = parentEl
  │               forEach child → mountDOM(child, parentEl, index + i)  ← recurse
  │
  └─ COMPONENT → createComponentNode
                  renderFn = vdom.factory()                ← factory called ONCE
                  vdom.renderFn = renderFn
                  childVdom = renderFn(state, emit, props)
                  vdom.renderedVNode = childVdom
                  mountDOM(childVdom, parentEl, index)     ← recurse on rendered tree
                  vdom.el = childVdom.el
```
