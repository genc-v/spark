# createApp

`src/app.ts` wires state, reducers, and a view function into a self-contained update loop. It returns an object with `mount`, `unmount`, `emit`, and `scheduleRender`.

## TypeScript Types

### Reducer\<S, P\>

A pure function that takes the current state and an optional payload, and returns new state. Must never mutate state in place.

```ts
type Reducer<S, P = void> = (state: S, payload: P) => S

// Examples:
const increment: Reducer<State> = (s) => ({ ...s, count: s.count + 1 })

const add: Reducer<State, number> = (s, n) => ({ ...s, count: s.count + n })
```

### PayloadOf\<R\>

A mapped type that extracts the payload type for each command in a reducers object. Used internally by `Emit<R>` to produce per-command type checking.

```ts
type PayloadOf<R> = {
  [K in keyof R]: R[K] extends (...a: any[]) => any
    ? Parameters<R[K]> extends [any, infer P]
      ? P // two-arg reducer → payload type is P
      : void // one-arg reducer → no payload
    : never
}

// Given:
const reducers = {
  increment: (s: State) => s, // one arg
  add: (s: State, n: number) => s, // two args
}

// PayloadOf<typeof reducers> =
// { increment: void, add: number }
```

### Emit\<R\>

The type of the `emit` function. When `R` is the concrete reducers type, emit is fully type-safe:

- Command names are restricted to keys of `R`
- Payload is required with the correct type when the reducer takes one
- Payload is forbidden when the reducer takes none

```ts
type Emit<R = any> = [unknown] extends [R]
  ? (eventName: string, payload?: unknown) => void
  : <K extends keyof R & string>(
      eventName: K,
      ...args: PayloadOf<R>[K] extends void ? [] : [payload: PayloadOf<R>[K]]
    ) => void
```

```ts
// With typed reducers:
function View(state: State, emit: Emit<typeof reducers>) {
  emit('increment') // ✓ no payload
  emit('add', 5) // ✓ number payload
  emit('add') // ✗ TypeScript error — payload required
  emit('add', 'five') // ✗ TypeScript error — wrong type
  emit('unknown') // ✗ TypeScript error — not a key of reducers
}

// Without (loose signature — what the router uses):
function View(state: State, emit: Emit) {
  emit('anything', 'goes') // ✓ no type checking
}
```

### ViewFn\<S, R\>

The type of the view function — takes state and emit, returns a VNode.

```ts
type ViewFn<S, R = any> = (state: S, emit: Emit<R>) => VNode
```

### AppConfig\<S, R\>

The configuration object passed to `createApp`.

```ts
interface AppConfig<S, R = any> {
  state: S
  view: ViewFn<S, R>
  reducers?: R
}
```

---

## createApp(config)

```ts
export function createApp<S, R extends Record<string, (state: S, ...args: any[]) => S>>(
  config: AppConfig<S, R>
) {
  let { state } = config
  const { view, reducers = {} as R } = config

  let parentEl: HTMLElement | null = null
  let vdom: VNode | null = null

  const dispatcher = new Dispatcher()

  // ...
}
```

`state` is declared with `let` so reducers can reassign it. `vdom` is the current virtual DOM tree — `null` before mount, populated after.

---

## scheduleRender and RAF batching

```ts
let isRenderPending = false

function scheduleRender() {
  if (isRenderPending) return // already queued — don't queue again
  isRenderPending = true
  requestAnimationFrame(() => {
    renderApp()
    isRenderPending = false
  })
}
```

`requestAnimationFrame` defers `renderApp()` to the next browser paint. The `isRenderPending` flag collapses multiple `emit` calls in the same synchronous block into a single render:

```ts
// Three emits → only one render:
emit('increment') // scheduleRender() called, RAF queued, isRenderPending = true
emit('increment') // scheduleRender() called, isRenderPending already true → skip
emit('increment') // same
// ...next frame: renderApp() runs once with final state
```

Without `isRenderPending`, each `emit` would queue its own RAF, causing the view to run three times in the same frame.

---

## Wiring reducers

```ts
const subscriptions: (() => void)[] = [dispatcher.afterEveryCommand(scheduleRender)]

for (const actionName in reducers) {
  const reducer = reducers[actionName]
  const unsub = dispatcher.subscribe(actionName, (payload) => {
    state = reducer(state, payload) // state is reassigned, not mutated
  })
  subscriptions.push(unsub)
}
```

Each reducer is wrapped in a closure that captures `state` by reference (since `state` is declared with `let` in the outer scope). When the reducer runs, it returns new state and the assignment updates `state` for the next render.

---

## renderApp

Called by `scheduleRender` via `requestAnimationFrame`.

```ts
function renderApp() {
  resetComponentIds() // reset __c_0, __c_1 counter before each render
  const newVdom = view(state, emit) // call view — pure function of state
  vdom = patchDOM(vdom!, newVdom, parentEl!, state, emit) // diff and patch
}
```

`resetComponentIds()` is called here (and in `mount`) so components get consistent auto-keys on every render. `view(state, emit)` produces a new VNode tree. `patchDOM` returns the updated VNode (which becomes the new `vdom`).

---

## mount(parentEl)

```ts
mount(_parentEl: HTMLElement) {
  resetComponentIds();
  parentEl = _parentEl;
  vdom = view(state, emit);            // initial VNode tree
  mountDOM(vdom, parentEl, null, state, emit); // create real DOM
},
```

The first render uses `mountDOM` (not `patchDOM`) because there's no old VNode tree to diff against.

---

## unmount()

```ts
unmount() {
  destroyDOM(vdom!);                    // remove DOM nodes, clean up listeners
  vdom = null;
  subscriptions.forEach((unsub) => unsub()); // unsubscribe all reducers + after-hook
},
```

After `unmount`, no DOM nodes remain and no subscriptions are active. The app instance is safe to discard.

---

## emit

```ts
function emit(eventName: string, payload?: unknown) {
  dispatcher.dispatch(eventName, payload)
}
```

A thin wrapper around `dispatcher.dispatch`. Exposed from `createApp` so external code (like the router) can dispatch commands directly.

---

## scheduleRender (exported)

```ts
scheduleRender,
```

`scheduleRender` is also exported from `createApp` (and re-exported by `createRouter`) so external systems — specifically `utils/var.ts` — can trigger re-renders. This is how `createVar` setters cause re-renders without going through the Dispatcher.

---

## Full internal flow

```
createApp({ state, view, reducers })
  │
  ├─ dispatcher = new Dispatcher()
  ├─ dispatcher.afterEveryCommand(scheduleRender)   → subscriptions[0]
  ├─ for each reducer: dispatcher.subscribe(name, fn) → subscriptions[1..n]
  └─ returns { mount, unmount, emit, scheduleRender }

mount(parentEl)
  ├─ resetComponentIds()
  ├─ vdom = view(state, emit)
  └─ mountDOM(vdom, parentEl)

emit("action", payload)
  └─ dispatcher.dispatch("action", payload)
       ├─ reducer(state, payload) → state updated
       └─ afterEveryCommand → scheduleRender()
            └─ isRenderPending guard
               requestAnimationFrame(renderApp)
                 ├─ resetComponentIds()
                 ├─ newVdom = view(state, emit)
                 └─ vdom = patchDOM(vdom, newVdom, parentEl)

unmount()
  ├─ destroyDOM(vdom)
  └─ subscriptions.forEach(unsub)
```
