# Memoization

`src/memo.ts` provides a way to skip re-rendering components whose props haven't changed. When `memo()` wraps a component and its props are shallowly equal to the last render, it returns the exact same VNode object — and `patchDOM` skips the entire subtree in a single reference check.

## shallowEqual(objA, objB)

Compares two objects for shallow equality. Two objects are shallowly equal if they have the same keys and each value passes `Object.is()`.

```ts
function shallowEqual(objA: any, objB: any): boolean {
  // Same reference — trivially equal
  if (Object.is(objA, objB)) return true

  // If either is null or not an object — not equal (non-object values handled above)
  if (typeof objA !== 'object' || objA === null || typeof objB !== 'object' || objB === null) {
    return false
  }

  const keysA = Object.keys(objA)
  const keysB = Object.keys(objB)

  // Different number of keys — not equal
  if (keysA.length !== keysB.length) return false

  // Each value must be Object.is() equal
  for (let i = 0; i < keysA.length; i++) {
    if (
      !Object.prototype.hasOwnProperty.call(objB, keysA[i]) ||
      !Object.is(objA[keysA[i]], objB[keysA[i]])
    ) {
      return false
    }
  }

  return true
}
```

`Object.is()` is like `===` but handles `NaN` and `-0` correctly:

- `Object.is(NaN, NaN)` → `true` (unlike `NaN === NaN` which is `false`)
- `Object.is(0, -0)` → `false` (unlike `0 === -0` which is `true`)

> [!WARNING]
> Shallow equality only checks one level deep. If a prop is an object or array, only the **reference** is compared — not the contents. `shallowEqual({ items: [1,2,3] }, { items: [1,2,3] })` is `false` because the two arrays are different objects, even though they contain the same values.

---

## memo\<Props\>(component)

A higher-order function that wraps a component. Returns a new function that checks props before calling the original.

```ts
export function memo<Props extends Record<string, any>>(component: (props: Props) => VNode) {
  let prevProps: Props | null = null
  let prevVNode: VNode | null = null

  return function (nextProps: Props): VNode {
    if (prevProps && prevVNode && shallowEqual(prevProps, nextProps)) {
      return prevVNode // same reference — patchDOM skips this entire subtree
    }

    const newVNode = component(nextProps)
    prevProps = nextProps
    prevVNode = newVNode
    return newVNode
  }
}
```

`prevProps` and `prevVNode` live in the closure — they persist across renders without being stored anywhere outside `memo`.

---

## How the fast path works

The critical piece is that `patchDOM` checks `oldVdom === newVdom` as its very first operation:

```ts
export function patchDOM(oldVdom, newVdom, parentEl, state?, emit?) {
  if (oldVdom === newVdom) return newVdom // ← same reference → entire subtree skipped
  // ...
}
```

When `memo` returns `prevVNode` (the same object reference it returned last time), `patchDOM` compares `oldVdom === newVdom` → `true` and returns immediately. Not a single child is visited. For a component that renders a large tree, this is a significant win.

---

## Usage

`memo` wraps a component function that takes props directly — not the factory pattern. It's designed for **pure** components: given the same props, always produce the same output.

```ts
// Without memo:
function UserCard(props: { name: string; role: string }) {
  return html.div({ class: 'card' }, [
    html.span({}, [props.name]),
    html.span({ class: 'badge' }, [props.role]),
  ])
}

// With memo:
const UserCard = memo(function (props: { name: string; role: string }) {
  return html.div({ class: 'card' }, [
    html.span({}, [props.name]),
    html.span({ class: 'badge' }, [props.role]),
  ])
})

// Usage — props object must be stable across renders for memo to help:
html.component(UserCard, { name: 'Alice', role: 'admin' })
```

> [!NOTE]
> `memo` wraps a component function — not a factory. The component function is called directly with props, not `factory() → renderFn`. When used with `html.component`, the wrapped `memo` function _becomes_ the factory (it's called once and returns a render function? No — actually, `memo` returns a function that takes props and returns a VNode. When used as a component factory, `html.component(UserCard)` — the `UserCard` is the factory. But the factory is called with no args in `createComponentNode`: `vdom.factory()`. So `memo` components don't work directly with `html.component` unless the wrapped function is designed as a factory.

Actually, `memo` is most useful when used directly — not inside `html.component`. It's a caching wrapper around a function that takes props and returns a VNode. You'd call it in your render function:

```ts
const MemoizedCard = memo(UserCard)

// In a parent render function:
return html.div({}, [MemoizedCard({ name: props.name, role: props.role })])
```

---

## When to use

Use `memo` when:

- A component renders a large subtree
- Its props rarely change even when the parent re-renders
- The `shallowEqual` check is cheaper than diffing the output

Don't use `memo` when:

- Props change on every render anyway (memo provides no benefit)
- Props contain objects/arrays that are recreated each render (shallow equality will always fail)
- The component is cheap to render (the overhead of `shallowEqual` isn't worth it)
