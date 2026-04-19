# Destroy DOM

`src/destroy-dom.ts` removes real DOM nodes and cleans up event listeners. It mirrors `mountDOM` exactly — every node type that `mountDOM` creates, `destroyDOM` removes.

## Why destruction matters

If you just call `element.remove()` without cleaning up event listeners, those listeners keep a reference to the element alive in memory. The garbage collector can't collect the element because the listener is still registered. Over many component remounts, this causes a memory leak.

`destroyDOM` removes every listener using the exact same function references stored in `vdom.listeners` during `mountDOM`.

---

## destroyDOM(vdom)

The dispatcher. Calls the type-specific remover, then deletes `vdom.el`.

```ts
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
```

`delete vdom.el` runs after every case. This sets `vdom.el` to `undefined`, which signals to any code that might inspect the VNode afterward that it is no longer mounted.

---

## removeTextNode

```ts
function removeTextNode(vdom: TextNode) {
  vdom.el?.remove()
}
```

`vdom.el` is the real `Text` node. `.remove()` detaches it from the DOM. Optional chaining (`?.`) handles the case where the node was never mounted (though in practice that shouldn't happen).

---

## removeElementNode

The most important case. Three things must happen: remove the element, destroy children, remove event listeners.

```ts
function removeElementNode(vdom: ElementNode) {
  const { el, children, listeners } = vdom

  el?.remove() // 1. remove from the DOM

  children.forEach(destroyDOM) // 2. recursively destroy children
  //    (removes their DOM nodes and cleans their listeners)

  if (listeners) {
    for (const [name, handler] of Object.entries(listeners)) {
      el!.removeEventListener(name, handler) // 3. remove each event listener
    }
    delete vdom.listeners // free the reference
  }
}
```

### Order of operations matters

Children are destroyed before listeners are removed from the parent. This is intentional: if a child's event listener fires during the destruction process (unlikely but possible), the parent element is still in a valid state.

### Why removeEventListener needs the exact reference

`removeEventListener` requires the **exact same function object** that was passed to `addEventListener`. This is why `vdom.listeners` stores references to the handlers that were actually attached (not the ones from `props.on`, which are new closures each render).

```ts
// WRONG — this would silently fail, leaking the listener:
el.removeEventListener('click', props.on.click) // different object each render

// RIGHT — removes the exact handler that was attached:
el.removeEventListener('click', vdom.listeners.click) // same reference from mountDOM
```

---

## removeFragmentNodes

Fragments don't own a DOM element — they only own their children. So destruction only recurses into children; the parent element is left alone.

```ts
function removeFragmentNodes(vdom: FragmentNode) {
  vdom.children.forEach(destroyDOM)
  // Do NOT call vdom.el.remove() — vdom.el is the parent element, not a fragment-owned node
}
```

---

## removeComponentNode

Destroys the rendered VNode tree and clears cached references.

```ts
function removeComponentNode(vdom: ComponentNode) {
  if (vdom.renderedVNode) {
    destroyDOM(vdom.renderedVNode) // destroy whatever the component last rendered
  }
  delete vdom.renderFn // release the render function
  delete vdom.renderedVNode // release the rendered tree
}
```

`destroyDOM(vdom.renderedVNode)` recursively destroys the entire component tree — elements, fragments, nested components — following the same rules as above.

After `delete vdom.renderFn` and `delete vdom.renderedVNode`, the component VNode holds no references. If no other code holds a reference to the VNode itself, everything becomes eligible for garbage collection.

---

## Full Destroy Flow

```
destroyDOM(vdom)
  │
  ├─ TEXT      → removeTextNode
  │               vdom.el.remove()
  │               delete vdom.el
  │
  ├─ ELEMENT   → removeElementNode
  │               vdom.el.remove()
  │               forEach child → destroyDOM(child)     ← recurse
  │               forEach listeners → removeEventListener(name, handler)
  │               delete vdom.listeners
  │               delete vdom.el
  │
  ├─ FRAGMENT  → removeFragmentNodes
  │               forEach child → destroyDOM(child)     ← recurse
  │               delete vdom.el
  │
  └─ COMPONENT → removeComponentNode
                  destroyDOM(vdom.renderedVNode)         ← recurse into rendered tree
                  delete vdom.renderFn
                  delete vdom.renderedVNode
                  delete vdom.el
```
