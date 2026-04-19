# Teardown — `destroy-dom.ts`

`destroyDOM` removes a mounted VNode tree from the page and cleans up after it. It is called in two situations: when `patchDOM` replaces a node entirely (old and new are incompatible), and when the app is unmounted.

```ts
destroyDOM(vdom: VNode)
```

After the call, `vdom.el` is deleted. The VNode itself still exists in memory but it has no real DOM reference.

---

## How each node type is destroyed

### Text node

Calls `el.remove()`. No children, no listeners — nothing else to clean up.

### Element node

1. Calls `el.remove()` to detach from the page
2. Recursively calls `destroyDOM` on every child
3. Removes all event listeners using the references stored in `vdom.listeners` — this is why `mount-dom.ts` keeps `listeners` separate from `props.on`. Without the original function references, `removeEventListener` is a no-op and the handlers would leak.
4. Deletes `vdom.listeners`

### Fragment node

A fragment has no real DOM element of its own, so there is nothing to `remove`. It only recursively destroys its children.

### Component node

Destroys the `renderedVNode` (the VNode tree the component produced). Then cleans up the component's own cached state by deleting `renderFn` and `renderedVNode`.

---

## Flow

`destroyDOM` is called by `patchDOM` when two nodes are incompatible (full replacement), and by `createApp.unmount()` to tear down the whole tree.

```
patchDOM: !areNodesEqual(old, new)
  └─ destroyDOM(oldVdom)
       │
       └─ switch vdom.type
            │
            ├─ TEXT
            │    └─ vdom.el.remove()
            │    └─ delete vdom.el
            │
            ├─ ELEMENT
            │    ├─ vdom.el.remove()                  ← detach from page
            │    ├─ for each child: destroyDOM(child)  ← recurse depth-first
            │    ├─ for each [name, handler] in vdom.listeners:
            │    │    el.removeEventListener(name, handler)   ← prevent leaks
            │    ├─ delete vdom.listeners
            │    └─ delete vdom.el
            │
            ├─ FRAGMENT
            │    ├─ for each child: destroyDOM(child)  ← recurse (no el to remove)
            │    └─ delete vdom.el
            │
            └─ COMPONENT
                 ├─ destroyDOM(vdom.renderedVNode)     ← recurse into rendered tree
                 ├─ delete vdom.renderFn
                 ├─ delete vdom.renderedVNode
                 └─ delete vdom.el

  ↓ after destroyDOM returns:
  mountDOM(newVdom, parentEl, index)                  [mount-dom.ts]
```

The DOM removal order is **top-down**: the root element's `el.remove()` runs first, detaching the whole subtree from the page in one call. The subsequent `el.remove()` calls on child nodes are no-ops because they are already gone. Event listener cleanup then proceeds **depth-first** through the virtual DOM: each node's `destroyDOM` removes the node's children before removing the node's own listeners, so the deepest listeners are released first.

## Why event listener cleanup matters

Event listeners are attached to DOM elements by reference. If you remove an element from the page without calling `removeEventListener`, the listener reference is kept alive as long as something (like the `vdom.listeners` map) holds a reference to the handler function. In a long-running SPA that navigates between pages, not cleaning up listeners on every route change causes those handler references to accumulate. `destroyDOM` prevents this by walking the virtual DOM tree and explicitly calling `removeEventListener` on every element node using the original function references stored in `vdom.listeners`.
