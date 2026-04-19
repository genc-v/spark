# Reconciliation — `patch-dom.ts`

`patchDOM` is called on every re-render after the first. It compares an old VNode tree against a new one and applies the minimum set of real DOM changes needed to make the page match the new tree. Nodes that didn't change are left completely untouched.

```ts
patchDOM(oldVdom, newVdom, parentEl, state?, emit?) → VNode
```

Returns the new VNode (with `el` references filled in).

---

## The decision tree

For every pair of old/new nodes, `patchDOM` asks three questions in order:

### 1. Same object reference?

```ts
if (oldVdom === newVdom) return newVdom
```

If the old and new VNode are literally the same object, nothing changed. Skip the entire subtree instantly. This is the fast path that `memo()` exploits — returning the same VNode reference bypasses all diffing.

### 2. Same kind of node?

`areNodesEqual` returns `false` if the nodes differ in type or (for elements) tag name or (for components) key.

```ts
if (!areNodesEqual(oldVdom, newVdom)) {
  // tear down old, mount new in its place
  const index = findIndexInParent(parentEl, oldVdom.el)
  destroyDOM(oldVdom)
  mountDOM(newVdom, parentEl, index, state, emit)
  return newVdom
}
```

A `<div>` becoming a `<span>` is a full replacement — no point trying to patch properties.

### 3. Patch in place

If the nodes are the same kind, reuse the existing DOM element and update only what changed:

- **Text** — update `nodeValue` if the string changed
- **Element** — patch attributes, classes, styles, and event listeners; then recurse into children
- **Fragment** — recurse into children only
- **Component** — transfer the cached `renderFn` from old to new, call it with the new state/emit/props, recursively patch the rendered subtree

---

## Patching element properties

### Attributes

`objectsDiff` compares old and new props, producing three lists:

- **`removed`** — the property is set to `null` on the element AND `removeAttribute` is called. Both are needed: setting the DOM property to `null` clears it for IDL attributes (like `disabled`, `checked`), while `removeAttribute` removes it from the HTML attribute space.
- **`added` / `updated`** — if the new value is `null`/`undefined`, `removeAttribute` is called; `data-*` attributes use `setAttribute`; everything else is assigned directly as a DOM property (`el.value`, `el.href`, etc.).

### Classes

Old and new class strings are split into arrays with `toClassList`. `arraysDiff` finds what was added and removed. `classList.remove` and `classList.add` are called with only the deltas.

### Styles

Same pattern as attributes — `objectsDiff` finds what changed. Removed style properties are set to `null` on `el.style` to clear them; added/updated ones are assigned their new string value.

### Events

`patchEvents` compares old and new event maps with `objectsDiff` and applies three steps:

1. **Remove** listeners for every `removed` or `updated` event name via `removeEventListener` (using the original function reference stored in `vdom.listeners`).
2. **Carry forward** unchanged listeners — every entry in `oldListeners` that was neither removed nor updated is copied into the new result map. This is critical: without it, the reference to the original function would be lost, so a subsequent `removeEventListener` call would silently fail and leave zombie listeners attached to the DOM.
3. **Add** listeners for every `added` or `updated` event name via `addEventListener`, and store the new reference in the result map.

The merged `listeners` map is written back onto the new VNode so the next patch can remove them correctly.

---

## Patching children

`extractChildren` flattens any fragments first, so the algorithm always works on a flat list of concrete nodes.

`patchChildren` calls `arraysDiffSequence(oldChildren, newChildren, areNodesEqual, vnodeKey)`. The `vnodeKey` argument enables the O(n) fast path in `arraysDiffSequence` (see [`diff.md`](./diff.md)): removal checks use a pre-built `Set` and move lookups use key comparison, both O(1) for unique keys.

Each operation from the diff sequence maps to a DOM mutation:

| Operation | DOM action                                             |
| --------- | ------------------------------------------------------ |
| `ADD`     | `mountDOM` at the target index                         |
| `REMOVE`  | `destroyDOM`                                           |
| `MOVE`    | `insertBefore` to reposition, then `patchDOM` in place |
| `NOOP`    | `patchDOM` in place (recurse, but likely a no-op)      |

Elements with an explicit `key` prop get a unique `vnodeKey` (`tag:key`), so they are matched by identity and reordered with the minimum number of DOM moves. Elements without an explicit `key` share a `vnodeKey` based on tag (`\x00e:div`), so they are matched positionally among siblings of the same type — the same O(n × duplicates) behaviour as before for unkeyed lists.

---

## Component patching

```ts
case DOM_TYPES.COMPONENT: {
  newVdom.renderFn = oldVdom.renderFn; // preserve closure
  const newChildVdom = newVdom.renderFn(state, emit, newVdom.props);
  newVdom.renderedVNode = patchDOM(oldVdom.renderedVNode, newChildVdom, parentEl, state, emit);
  newVdom.el = newVdom.renderedVNode.el;
}
```

The `renderFn` (the closure from the original `factory()` call) is copied from old to new. This is what keeps component-local state alive across renders — the closure is never recreated, only called again with fresh state and props.

---

## Re-render visualizer

`patchDOM` checks for a `show-rerenders` class on `document.body` in three places:

- **Text node**: if the text value changed, the parent element gets `rerender-flash`
- **Element node**: if any **attribute, class, or style** was patched, the element gets `rerender-flash`. Event listener changes alone do not trigger the flash — `patchEvents` returns an `eventsChanged` flag but `patchElement` does not include it in its `didUpdate` return value.
- **Children**: if any child was added, removed, moved, or patched, the parent element gets `rerender-flash`

The flash is triggered by removing the class, forcing a reflow (`void el.offsetWidth`), then re-adding it — so the CSS transition restarts on every update. This is the same dev-only feature as in `mount-dom.ts`: add `show-rerenders` to `<body>` to visualise which parts of the DOM are being touched each frame.

---

## `areNodesEqual`

| Comparison                 | Equal when                                    |
| -------------------------- | --------------------------------------------- |
| Different types            | never                                         |
| Both elements, keyed       | both have a `key` prop and `key` values match |
| Both elements, unkeyed     | same `tag` (neither has a `key` prop)         |
| Both components            | same `key`                                    |
| Both text / both fragments | always                                        |

When one element has a `key` and the other does not, they are considered unequal (a full replace is triggered).

---

## Flow

`patchDOM` is called by `renderApp` inside `createApp` after every state change, and recursively by itself while walking the tree.

```
renderApp()                                           [app.ts]
  │
  ├─ resetComponentIds()                              [h.ts]
  ├─ newVdom = view(state, emit)                      → fresh VNode tree
  └─ vdom = patchDOM(oldVdom, newVdom, parentEl, state, emit)
       │
       ├─ oldVdom === newVdom?  → return immediately  ← memo() fast path
       │
       ├─ areNodesEqual(old, new)?
       │    NO → findIndexInParent(parentEl, old.el)
       │         destroyDOM(oldVdom)                  [destroy-dom.ts]
       │         mountDOM(newVdom, parentEl, index)   [mount-dom.ts]
       │         return newVdom
       │
       └─ YES (same kind) → patch in place
            │
            ├─ newVdom.el = oldVdom.el               ← reuse the real DOM node
            │
            ├─ TEXT  → if value changed: el.nodeValue = newVdom.value
            │
            ├─ ELEMENT
            │    └─ patchElement(oldVdom, newVdom)
            │         ├─ patchAttrs(el, oldAttrs, newAttrs)
            │         │    └─ objectsDiff → added/removed/updated → set/remove on el
            │         ├─ patchClasses(el, oldClass, newClass)
            │         │    └─ arraysDiff → classList.remove/add             [diff.ts]
            │         ├─ patchStyles(el, oldStyle, newStyle)
            │         │    └─ objectsDiff → el.style[prop] = ...
            │         └─ patchEvents(el, oldListeners, oldEvents, newEvents)
            │              ├─ objectsDiff → removed/updated: removeEventListener
            │              ├─ carry forward unchanged listeners from oldListeners
            │              └─ added/updated: addEventListener + store new reference
            │
            ├─ COMPONENT
            │    └─ newVdom.renderFn = oldVdom.renderFn  ← closure preserved!
            │         newChildVdom = renderFn(state, emit, newVdom.props)
            │         newVdom.renderedVNode = patchDOM(old.renderedVNode, newChildVdom, ...)  ← recurse
            │         newVdom.el = newVdom.renderedVNode.el
            │
            └─ ELEMENT / FRAGMENT → patchChildren(oldVdom, newVdom, state, emit)
                 ├─ oldChildren = extractChildren(oldVdom)  [h.ts]  ← flatten fragments
                 ├─ newChildren = extractChildren(newVdom)
                 └─ diffSeq = arraysDiffSequence(old, new, areNodesEqual, vnodeKey)  [diff.ts]
                      │  vnodeKey enables O(1) isRemoval (Set) and O(1) findIndexFrom (key compare)
                      │
                      └─ for each op in diffSeq:
                           ADD    → mountDOM(op.item, parentEl, op.index)
                           REMOVE → destroyDOM(op.item)
                           MOVE   → insertBefore to reposition + patchDOM in place
                           NOOP   → patchDOM(oldChildren[op.originalIndex], newChildren[op.index], ...)  ← recurse
```
