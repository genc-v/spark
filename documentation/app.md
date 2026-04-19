# App — `app.ts`

`createApp` is the entry point for the framework. It takes your state, reducers, and view function and returns an object with `mount`, `unmount`, `emit`, and `scheduleRender`. Calling `mount` renders the initial UI and starts the update cycle.

```ts
const app = createApp({ state, reducers, view })
app.mount(document.getElementById('app')!)
```

---

## `createApp(config)`

```ts
createApp<S, R>({
  state: S,
  view: (state: S, emit: Emit<R>) => VNode,
  reducers?: R,
})
```

| Field      | Description                                                              |
| ---------- | ------------------------------------------------------------------------ |
| `state`    | Initial application state                                                |
| `view`     | A function that takes state and returns a VNode tree                     |
| `reducers` | An object mapping command names to pure functions that produce new state |

Returns an object with `mount`, `unmount`, `emit`, and `scheduleRender`.

---

## Lifecycle

### `mount(parentEl)`

1. Calls `resetComponentIds()` to reset the component key counter
2. Calls `view(state, emit)` to produce the initial VNode tree
3. Calls `mountDOM(vdom, parentEl)` to render it into the real DOM

### `unmount()`

1. Calls `destroyDOM(vdom)` to remove all DOM nodes and clean up listeners
2. Calls every unsubscribe function collected during setup (reducer subscriptions, after-hook)

---

## The update cycle

```
emit("command", payload)
  → dispatcher.dispatch("command", payload)
    → reducer: state = reducers.command(state, payload)
    → afterEveryCommand hook: scheduleRender()
      → requestAnimationFrame → renderApp()
        → view(state, emit) → newVdom
        → patchDOM(oldVdom, newVdom, parentEl)
        → vdom = newVdom
```

`scheduleRender` uses an `isRenderPending` flag to batch multiple `emit` calls into a single frame — if you emit three commands synchronously, the DOM is updated only once.

---

## Reducers

Each reducer is a pure function that takes the current state and an optional payload and returns new state:

```ts
const reducers = {
  increment: (state: S) => ({ ...state, count: state.count + 1 }),
  add: (state: S, n: number) => ({ ...state, count: state.count + n }),
}
```

`createApp` subscribes each reducer to the dispatcher automatically. When a command is dispatched, the matching reducer runs and its return value becomes the new state.

---

## TypeScript types

### `Reducer<S, P>`

```ts
type Reducer<S, P = void> = (state: S, payload: P) => S
```

### `PayloadOf<R>`

Extracts the payload type for each command in a reducers object. A one-argument reducer produces `void` (no payload required); a two-argument reducer produces the type of its second argument.

```ts
const reducers = {
  increment: (s: S) => s, // PayloadOf → void
  add: (s: S, n: number) => s, // PayloadOf → number
}
```

### `Emit<R>`

The type of the `emit` function. When `R` is the concrete reducers type, `emit` is fully typesafe:

- Command names are restricted to keys of `R`
- Payload is required with the right type when the reducer takes one
- Payload is forbidden when the reducer takes none

```ts
type Emit<R = any> = ...

// Usage in a view:
function View(state: S, emit: Emit<typeof reducers>) {
  emit("increment");         // ok — no payload
  emit("add", 5);            // ok — number payload
  emit("add");               // error — payload required
  emit("add", "five");       // error — wrong type
  emit("unknown");           // error — not a key of reducers
}
```

When `R` is `any` (the default), `emit` falls back to the loose `(name: string, payload?: unknown) => void` signature, which is what the router uses.

### `ViewFn<S, R>`

```ts
type ViewFn<S, R = any> = (state: S, emit: Emit<R>) => VNode
```

---

## Flow

```
── bootstrap ──────────────────────────────────────────────────

createApp({ state, view, reducers })
  │
  ├─ dispatcher = new Dispatcher()                   [dispatcher.ts]
  │
  ├─ for each actionName in reducers:
  │    dispatcher.subscribe(actionName, (payload) => {
  │      state = reducers[actionName](state, payload)
  │    })
  │
  ├─ dispatcher.afterEveryCommand(scheduleRender)     ← render after every emit
  │
  └─ returns { mount, unmount, emit, scheduleRender }


── mount(parentEl) ─────────────────────────────────────────────

mount(parentEl)
  ├─ resetComponentIds()                             [h.ts]
  ├─ vdom = view(state, emit)                        → initial VNode tree
  └─ mountDOM(vdom, parentEl, null, state, emit)     [mount-dom.ts]
       └─ real DOM created and inserted


── emit("command", payload) ────────────────────────────────────

emit("increment")
  └─ dispatcher.dispatch("increment", undefined)     [dispatcher.ts]
       ├─ reducer runs → state updated
       └─ afterEveryCommand → scheduleRender()
            └─ isRenderPending guard (skip if already queued)
               requestAnimationFrame(renderApp)


── renderApp() ─────────────────────────────────────────────────

renderApp()
  ├─ resetComponentIds()                             [h.ts]
  ├─ newVdom = view(state, emit)                     → new VNode tree
  └─ vdom = patchDOM(vdom, newVdom, parentEl, state, emit)   [patch-dom.ts]
       └─ minimal DOM mutations applied


── unmount() ───────────────────────────────────────────────────

unmount()
  ├─ destroyDOM(vdom)                                [destroy-dom.ts]
  │    └─ all DOM nodes removed, listeners cleaned up
  └─ subscriptions.forEach(unsub => unsub())         ← reducer + afterHook subscriptions released
```
