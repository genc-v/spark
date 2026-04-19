# Memo — `memo.ts`

`memo` is a higher-order function that wraps a component and skips re-rendering it when its props haven't changed. It works by returning the exact same VNode reference from the previous render — `patchDOM` detects this via reference equality and skips diffing the entire subtree.

```ts
import { memo } from './src/index'

const ExpensiveList = memo(({ items }) => {
  return ul(items.map((item) => li([item.name])))
})
```

---

## How it works

```ts
function memo<Props>(component: (props: Props) => VNode) {
  let prevProps: Props | null = null
  let prevVNode: VNode | null = null

  return function (nextProps: Props): VNode {
    if (prevProps && prevVNode && shallowEqual(prevProps, nextProps)) {
      return prevVNode // same reference → patchDOM skips this subtree
    }
    const newVNode = component(nextProps)
    prevProps = nextProps
    prevVNode = newVNode
    return newVNode
  }
}
```

On each render, `memo` checks if props changed via shallow equality. If they haven't, it returns the previous VNode unchanged. `patchDOM` hits the `oldVdom === newVdom` fast path and skips this node and everything below it entirely.

---

## Shallow equality

Two values are shallowly equal if:

- `Object.is(a, b)` is true (same primitive or same reference), **or**
- Both are objects with the same keys and each key's value passes `Object.is`

```ts
shallowEqual({ a: 1, b: 2 }, { a: 1, b: 2 }) // true
shallowEqual({ a: 1, b: { x: 1 } }, { a: 1, b: { x: 1 } }) // false — different object references
```

Nested objects are compared by reference, not deeply. If you pass a new object literal on every render (e.g. `{ style: { color: "red" } }`), `memo` will always re-render even if the values inside are the same. Keep props stable — primitives and object references that don't change between renders.

---

## When to use it

Use `memo` on components that:

- Render a large subtree
- Receive the same props most of the time
- Are called on every render because they sit high in the tree

Don't use it on every component by default — the shallow equality check has a cost too. Reach for `memo` when you can measure or predict that a subtree is expensive and its props are stable.

---

## Flow

```
── setup ───────────────────────────────────────────────────────

const ExpensiveList = memo(({ items }) => ul(items.map(...)))
  └─ prevProps = null
     prevVNode = null
     returns wrapper function


── render (props changed) ──────────────────────────────────────

renderApp() → view(state, emit)
  └─ ExpensiveList({ items: state.items })   ← wrapper called
       ├─ shallowEqual(prevProps, { items }) → false  (first call or props differ)
       ├─ newVNode = component({ items })    ← original function runs
       ├─ prevProps = { items }
       ├─ prevVNode = newVNode
       └─ return newVNode                    → patchDOM diffs normally


── render (props unchanged) ────────────────────────────────────

renderApp() → view(state, emit)
  └─ ExpensiveList({ items: state.items })   ← wrapper called
       ├─ shallowEqual(prevProps, { items }) → true
       └─ return prevVNode                   ← SAME object reference

patchDOM(oldVdom, prevVNode, parentEl)       [patch-dom.ts]
  └─ oldVdom === prevVNode  → return immediately
       └─ entire subtree skipped, zero DOM work
```
