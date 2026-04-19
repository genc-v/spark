# Reconciliation

`src/patch-dom.ts` is the reconciliation algorithm. Instead of destroying the whole DOM and rebuilding it every time state changes, it compares the old and new virtual DOM trees and applies **only the differences**. This is what makes the framework fast.

## patchDOM(oldVdom, newVdom, parentEl, state?, emit?)

The main entry point. Returns the VNode that now represents the current DOM state (always `newVdom` unless the nodes were incompatible and the old one was replaced).

```ts
export function patchDOM(
  oldVdom: VNode,
  newVdom: VNode,
  parentEl: HTMLElement,
  state?: any,
  emit?: any
): VNode {
  // FAST PATH: same reference → nothing changed, skip entire subtree
  if (oldVdom === newVdom) return newVdom

  // INCOMPATIBLE: different types or tags → replace entirely
  if (!areNodesEqual(oldVdom, newVdom)) {
    const index = findIndexInParent(parentEl, oldVdom.el as Node)
    destroyDOM(oldVdom)
    mountDOM(newVdom, parentEl, index, state, emit)
    return newVdom
  }

  // COMPATIBLE: transfer el reference, patch in place
  ;(newVdom as { el?: Node }).el = oldVdom.el

  switch (newVdom.type) {
    case DOM_TYPES.TEXT: {
      /* update nodeValue if changed */ break
    }
    case DOM_TYPES.ELEMENT: {
      patchElement(oldVdom, newVdom)
      break
    }
    case DOM_TYPES.COMPONENT: {
      /* transfer renderFn, call it, recurse */ return newVdom
    }
  }

  patchChildren(oldVdom, newVdom, state, emit)
  return newVdom
}
```

### The same-reference fast path

```ts
if (oldVdom === newVdom) return newVdom
```

This is the `memo()` optimization. If a component's `memo()` wrapper returns the exact same VNode object it returned last time (because props haven't changed), `patchDOM` skips the entire subtree in a single comparison. The DOM is not touched at all.

### When nodes are incompatible

If `areNodesEqual` returns false (different type, or same type but different tag/key), there's no safe way to patch in place. The old node is destroyed and the new one is mounted fresh:

```ts
const index = findIndexInParent(parentEl, oldVdom.el)
destroyDOM(oldVdom) // remove old DOM, clean up listeners
mountDOM(newVdom, parentEl, index, state, emit) // insert new DOM at same position
```

`findIndexInParent` is called **before** `destroyDOM` because after destruction `oldVdom.el` is deleted.

---

## areNodesEqual(nodeOne, nodeTwo)

Determines whether two VNodes are "the same" — meaning we can reuse the DOM element and patch its properties in-place rather than replacing it.

```ts
function areNodesEqual(nodeOne: VNode, nodeTwo: VNode): boolean {
  if (nodeOne.type !== nodeTwo.type) return false

  if (nodeOne.type === DOM_TYPES.ELEMENT && nodeTwo.type === DOM_TYPES.ELEMENT) {
    return nodeOne.tag === nodeTwo.tag // div≠span even if same type
  }

  if (nodeOne.type === DOM_TYPES.COMPONENT && nodeTwo.type === DOM_TYPES.COMPONENT) {
    return nodeOne.key === nodeTwo.key // components matched by key
  }

  return true // TEXT and FRAGMENT: same type is enough
}
```

Two `TextNode`s are always compatible — the text content is patched in-place. Two `FragmentNode`s are always compatible. Two `ElementNode`s are compatible only if they share the same tag — you can't reuse a `<div>` for a `<span>`.

---

## objectsDiff(oldObj, newObj)

Computes the added, removed, and updated keys between two plain objects. Used by `patchAttrs`, `patchStyles`, and `patchEvents`.

```ts
function objectsDiff(oldObj, newObj) {
  const oldKeys = Object.keys(oldObj)
  const newKeys = Object.keys(newObj)
  return {
    added: newKeys.filter((key) => !(key in oldObj)),
    removed: oldKeys.filter((key) => !(key in newObj)),
    updated: newKeys.filter((key) => key in oldObj && oldObj[key] !== newObj[key]),
  }
}
```

---

## patchElement(oldVdom, newVdom)

Orchestrates all property patching for an `ElementNode`. Splits `props` into `class`, `style`, `on`, and remaining attributes, then patches each separately. Returns `true` if anything changed (used by the rerender visualizer).

```ts
function patchElement(oldVdom: ElementNode, newVdom: ElementNode): boolean {
  const el = oldVdom.el!
  const { class: oldClass, style: oldStyle, on: oldEvents, ...oldAttrs } = oldVdom.props
  const { class: newClass, style: newStyle, on: newEvents, ...newAttrs } = newVdom.props

  let didUpdate = false
  if (patchAttrs(el, oldAttrs, newAttrs)) didUpdate = true
  if (patchClasses(el, oldClass, newClass)) didUpdate = true
  if (patchStyles(el, oldStyle ?? {}, newStyle ?? {})) didUpdate = true

  const { newListeners, eventsChanged } = patchEvents(
    el,
    oldVdom.listeners ?? {},
    oldEvents ?? {},
    newEvents ?? {}
  )
  newVdom.listeners = newListeners
  if (eventsChanged) didUpdate = true

  return didUpdate
}
```

---

## patchAttrs

Applies `objectsDiff` to the non-class, non-style, non-event props. Removed attrs are set to null and removed. Added and updated attrs are assigned directly (using the same logic as `setAttributes` in mount-dom).

```ts
function patchAttrs(el, oldAttrs, newAttrs): boolean {
  const { added, removed, updated } = objectsDiff(oldAttrs, newAttrs)

  for (const attr of removed) {
    ;(el as any)[attr] = null
    el.removeAttribute(attr)
  }
  for (const attr of added.concat(updated)) {
    const value = newAttrs[attr]
    if (value == null) {
      el.removeAttribute(attr)
    } else if (attr.startsWith('data-')) {
      el.setAttribute(attr, String(value))
    } else {
      ;(el as any)[attr] = value // direct property assignment
    }
  }
  return added.length > 0 || removed.length > 0 || updated.length > 0
}
```

---

## patchClasses

Converts class values to string arrays using `toClassList`, diffs them with `arraysDiff`, and applies to `classList`.

```ts
function patchClasses(el, oldClass?, newClass?): boolean {
  const oldClasses = toClassList(oldClass)
  const newClasses = toClassList(newClass)
  const { added, removed } = arraysDiff(oldClasses, newClasses)
  if (removed.length > 0) el.classList.remove(...removed)
  if (added.length > 0) el.classList.add(...added)
  return added.length > 0 || removed.length > 0
}

function toClassList(classes?: string | string[]): string[] {
  if (!classes) return []
  return (Array.isArray(classes) ? classes : classes.split(/(\s+)/)).filter((s) => s.trim() !== '')
}
```

`toClassList` handles both string (`"foo bar"`) and array (`["foo", "bar"]`) forms, splitting strings on whitespace and filtering empty strings that result from multiple spaces.

---

## patchStyles

Same pattern as attrs — `objectsDiff` to find what changed, then apply directly to `el.style`.

```ts
function patchStyles(el, oldStyle, newStyle): boolean {
  const { added, removed, updated } = objectsDiff(oldStyle, newStyle)
  for (const s of removed) (el.style as any)[s] = null
  for (const s of added.concat(updated)) (el.style as any)[s] = newStyle[s]
  return added.length > 0 || removed.length > 0 || updated.length > 0
}
```

---

## patchEvents

The most subtle patch function. It must remove old listeners and add new ones, **while preserving unchanged listeners**.

```ts
function patchEvents(el, oldListeners, oldEvents, newEvents) {
  const { removed, added, updated } = objectsDiff(oldEvents, newEvents)

  // Remove handlers that were removed or changed
  for (const name of removed.concat(updated)) {
    el.removeEventListener(name, oldListeners[name])
  }

  // Build result: preserve unchanged listeners + add new/updated ones
  const result: Record<string, EventListener> = {}

  for (const name in oldListeners) {
    if (!removed.includes(name) && !updated.includes(name)) {
      result[name] = oldListeners[name] // keep the existing reference
    }
  }
  for (const name of added.concat(updated)) {
    el.addEventListener(name, newEvents[name])
    result[name] = newEvents[name]
  }

  return {
    newListeners: result,
    eventsChanged: added.length > 0 || removed.length > 0 || updated.length > 0,
  }
}
```

> [!IMPORTANT]
> The "preserve unchanged listeners" step is critical. An earlier version only returned `added` and `updated` listeners in the result, which meant unchanged listeners were "lost" from `newVdom.listeners`. On the next patch, `removeEventListener` couldn't find the original reference — leaving zombie listeners and stacked handlers accumulating on the element. The fix: explicitly copy listeners that are neither removed nor updated from `oldListeners` into `result`.

---

## patchChildren

Diffs the child arrays of two compatible VNodes and applies the resulting operations.

```ts
function patchChildren(oldVdom, newVdom, state?, emit?): boolean {
  const oldChildren = extractChildren(oldVdom) // flatten fragments
  const newChildren = extractChildren(newVdom)
  const parentEl = oldVdom.el as HTMLElement

  const diffSeq = arraysDiffSequence(oldChildren, newChildren, areNodesEqual)

  for (const operation of diffSeq) {
    switch (operation.op) {
      case ARRAY_DIFF_OP.ADD: {
        mountDOM(operation.item, parentEl, operation.index, state, emit)
        break
      }
      case ARRAY_DIFF_OP.REMOVE: {
        destroyDOM(operation.item)
        break
      }
      case ARRAY_DIFF_OP.MOVE: {
        const oldChild = oldChildren[operation.originalIndex]
        const newChild = newChildren[operation.index]
        const el = oldChild.el as ChildNode
        const elAtTarget = parentEl.childNodes[operation.index]
        parentEl.insertBefore(el, elAtTarget) // move in real DOM
        patchDOM(oldChild, newChild, parentEl, state, emit) // patch after moving
        break
      }
      case ARRAY_DIFF_OP.NOOP: {
        patchDOM(
          oldChildren[operation.originalIndex],
          newChildren[operation.index],
          parentEl,
          state,
          emit
        )
        break
      }
    }
  }
}
```

### MOVE does not destroy+mount

Unlike replacing an incompatible node, MOVE reuses the existing DOM element. It calls `insertBefore` to physically relocate the element in the DOM, then calls `patchDOM(oldChild, newChild)` to update any changed properties. This preserves browser state (focus, scroll position, input value) that would be lost if the element were destroyed and remounted.

---

## patchDOM for COMPONENT

Component patching transfers the cached `renderFn` from old to new, calls it, then recursively patches the rendered tree.

```ts
case DOM_TYPES.COMPONENT: {
  newVdom.renderFn = oldVdom.renderFn;   // transfer the cached render function
  const newChildVdom = newVdom.renderFn!(state, emit, newVdom.props);
  newVdom.renderedVNode = patchDOM(
    oldVdom.renderedVNode!,
    newChildVdom,
    parentEl,
    state,
    emit
  );
  newVdom.el = newVdom.renderedVNode.el;
  return newVdom;
}
```

The factory is **not** called again — only `renderFn` is called. The component's local state (closure variables, reactive vars) is preserved because the closure itself is preserved.

---

## Rerender Debug Mode

When `document.body.classList.contains("show-rerenders")`, elements that were patched get `rerender-flash` added via a forced reflow trick:

```ts
const el = newVdom.el as HTMLElement
el.classList.remove('rerender-flash')
void el.offsetWidth // force reflow so the animation restarts
el.classList.add('rerender-flash')
```

`void el.offsetWidth` is a well-known browser trick to force a style/layout recalculation, which resets CSS animation state so the pulse plays again even if the class was already present.

---

## Full Patch Flow

```
patchDOM(oldVdom, newVdom, parentEl)
  │
  ├─ oldVdom === newVdom?   → return (memo fast path)
  │
  ├─ !areNodesEqual?        → findIndexInParent → destroyDOM → mountDOM
  │
  └─ compatible nodes:
       newVdom.el = oldVdom.el   (transfer DOM reference)
       │
       ├─ TEXT:      if value changed → el.nodeValue = newVdom.value
       │
       ├─ ELEMENT:   patchElement(oldVdom, newVdom)
       │               patchAttrs    (objectsDiff → set/remove)
       │               patchClasses  (arraysDiff → classList.add/remove)
       │               patchStyles   (objectsDiff → el.style[prop])
       │               patchEvents   (objectsDiff → removeEventListener + addEventListener)
       │             patchChildren(oldVdom, newVdom)
       │               extractChildren on both → flat VNode arrays
       │               arraysDiffSequence(old, new, areNodesEqual)
       │               for each op:
       │                 ADD    → mountDOM(item, parentEl, index)
       │                 REMOVE → destroyDOM(item)
       │                 MOVE   → insertBefore + patchDOM(oldChild, newChild)
       │                 NOOP   → patchDOM(oldChild, newChild)  ← recurse
       │
       ├─ FRAGMENT:  patchChildren (same as element)
       │
       └─ COMPONENT: newVdom.renderFn = oldVdom.renderFn
                     newChildVdom = renderFn(state, emit, props)
                     patchDOM(oldVdom.renderedVNode, newChildVdom)  ← recurse
```
