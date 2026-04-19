# Component Pattern

Components in spark are closures. A factory function is called once on mount to create local state and set up side effects. It returns a render function that is called on every update. The render function has access to the closed-over local state but always receives fresh global state and props.

---

## The factory pattern

```ts
function createCounter() {
  // ── setup: runs once on mount ──
  let count = 0

  // ── render function: runs on every update ──
  return (_state, _emit, _props) =>
    div([
      p([`${count}`]),
      button(
        {
          on: {
            click: () => {
              count++
              scheduleRender()
            },
          },
        },
        ['+']
      ),
    ])
}
```

Mount: `vdom.factory()` → `createCounter()` → returns render fn, stored as `vdom.renderFn`  
Update: `vdom.renderFn(state, emit, props)` — same closure, same `count`, fresh state

---

## Creating a component node

Use `html.component` to produce a `ComponentNode`:

```ts
// auto key — stable as long as position in the tree doesn't change
html.component(createCounter, { initialValue: 0 })

// explicit string key — stable regardless of position
html.component('counter', createCounter, { initialValue: 0 })
```

The component is mounted and patched by the framework's DOM engine. From the outside it looks like any other VNode.

---

## Local variable vs reactive variable

A **local variable** is a plain `let` in the factory closure. Changing it does not automatically trigger a re-render — you need to call `scheduleRender()` explicitly after mutating it.

```ts
function createMenu() {
  let open = false // local variable

  return (_state, _emit, _props) =>
    div([
      button(
        {
          on: {
            click: () => {
              open = !open
              scheduleRender()
            },
          },
        },
        ['toggle']
      ),
      open ? div(['menu contents']) : null,
    ])
}
```

A **reactive variable** (from `createVar`) schedules a re-render automatically whenever its value is set:

```ts
function createMenu() {
  const open = createVar(false) // reactive variable

  return (_state, _emit, _props) =>
    div([
      button(
        {
          on: {
            click: () => {
              open.value = !open.value
            },
          },
        },
        ['toggle']
      ),
      open.value ? div(['menu contents']) : null,
    ])
}
```

Use a local `let` when you want to control exactly when the re-render happens. Use `createVar` when any assignment should immediately queue a re-render.

---

## Receiving props

Props are passed as the third argument to the render function:

```ts
function createBadge() {
  return (_state, _emit, props: { label: string; count: number }) =>
    span({ class: 'badge' }, [`${props.label}: ${props.count}`])
}

// usage
html.component(createBadge, { label: 'unread', count: 4 })
```

Props are re-evaluated on every render. Local state in the closure persists across renders.

---

## Component keys and identity

`patchDOM` uses the component's `key` to decide whether old and new component nodes are the "same" component. If the key matches, the existing `renderFn` (and its closure) is reused. If the key changes, the old component is destroyed and a new one is mounted from scratch.

- **Auto keys** (`__c_0`, `__c_1`, …) are reset before every render via `resetComponentIds()`. A component at the same position in the tree gets the same key each time — its state persists.
- **Explicit string keys** are always stable. Use them when a component might shift position between renders (e.g. inside a list) and you want its state preserved.

---

## Flow

```
── first render (mount) ────────────────────────────────────────

view(state, emit)
  └─ html.component("counter", createCounter, { initialValue: 0 })
       └─ hComponent("counter", createCounter, { initialValue: 0 })  [h.ts]
            └─ ComponentNode { key: "counter", factory: createCounter, props: { initialValue: 0 } }

mountDOM(ComponentNode, parentEl, ...)                 [mount-dom.ts]
  └─ createComponentNode(vdom, parentEl, ...)
       ├─ renderFn = vdom.factory()                    ← createCounter() runs ONCE
       │    ├─ let count = 0                           ← local state created
       │    └─ returns (state, emit, props) => ...     ← render function
       ├─ vdom.renderFn = renderFn                     ← cached on the VNode
       ├─ childVdom = renderFn(state, emit, { initialValue: 0 })
       ├─ mountDOM(childVdom, parentEl, ...)            ← recurse into component output
       └─ vdom.el = childVdom.el


── subsequent renders (patch) ──────────────────────────────────

renderApp() → patchDOM(oldComponentNode, newComponentNode, parentEl, ...)  [patch-dom.ts]
  │
  ├─ areNodesEqual(old, new)?  key "counter" === "counter"  → YES
  │
  ├─ newVdom.el = oldVdom.el
  │
  └─ COMPONENT branch:
       ├─ newVdom.renderFn = oldVdom.renderFn           ← SAME closure, count still alive
       ├─ newChildVdom = renderFn(state, emit, newProps) ← render function called again
       └─ newVdom.renderedVNode = patchDOM(old.renderedVNode, newChildVdom, ...)  ← recurse


── local variable update ───────────────────────────────────────

button click → count++ → scheduleRender()             [utils/var.ts]
  └─ requestAnimationFrame(renderApp)
       └─ renderApp()
            └─ renderFn(state, emit, props)            ← closure now reads count = 1
                 └─ patchDOM diffs old vs new child tree
                      └─ only the text node showing the count gets updated
```
