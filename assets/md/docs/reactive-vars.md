# Reactive Variables

`utils/var.ts` provides local component state that automatically schedules re-renders when written to — without going through the Dispatcher or reducers.

## The problem it solves

Global state (managed by reducers via `emit`) is great for data shared across the app. But for local UI state — is this dropdown open? has the user scrolled? — routing through a global reducer adds boilerplate.

`createVar` gives you a simple reactive value: read it, write it, and the UI re-renders automatically.

---

## Module structure

The entire file is 22 lines. There is one module-level variable that acts as the bridge between reactive vars and the render scheduler.

```ts
let _schedule: (() => void) | null = null
```

This is `null` until `connectVars` is called. If a `createVar` setter fires before `connectVars` (e.g., during module initialization), `_schedule?.()` does nothing — the optional chain silently no-ops.

---

## connectVars(schedule)

Called once in `main.ts` after `createRouter` returns. Stores the router's `scheduleRender` function in the module-level `_schedule` variable.

```ts
export function connectVars(schedule: () => void) {
  _schedule = schedule
}

// In main.ts:
connectVars(router.scheduleRender)
```

After this call, every `createVar` setter anywhere in the app will call `router.scheduleRender()`.

---

## scheduleRender()

A convenience export. Components that use plain mutable local state (not `createVar`) can call this directly to trigger a re-render.

```ts
export function scheduleRender() {
  _schedule?.()
}

// Usage in a component factory:
function createDropdown() {
  let isOpen = false
  return () =>
    html.div({}, [
      html.button(
        {
          on: {
            click: () => {
              isOpen = !isOpen
              scheduleRender() // ← manual trigger
            },
          },
        },
        [isOpen ? 'Close ▲' : 'Open ▼']
      ),
      isOpen ? html.div({ class: 'menu' }, ['...']) : null,
    ])
}
```

---

## createVar\<V\>(initial)

Creates a reactive variable. Returns an object with a getter and setter. Writing to the setter calls `_schedule()` automatically.

```ts
export function createVar<V>(initial: V) {
  let _val = initial
  return {
    get value(): V {
      return _val
    },
    set value(v: V) {
      _val = v
      _schedule?.() // trigger re-render
    },
  }
}
```

The getter and setter use JavaScript's property accessor syntax — reading `myVar.value` calls the getter, writing `myVar.value = x` calls the setter.

```ts
// Creating:
const count = createVar(0)
const isOpen = createVar(false)
const text = createVar('')

// Reading:
count.value // 0
isOpen.value // false

// Writing (triggers re-render):
count.value = 5 // re-render scheduled
isOpen.value = true // re-render scheduled

// The read in the render function reflects the new value:
;() => html.span({}, [String(count.value)])
```

---

## Comparison with plain let

```ts
// Plain let — requires manual scheduleRender():
let isOpen = false
button({
  on: {
    click: () => {
      isOpen = !isOpen
      scheduleRender()
    },
  },
})

// createVar — automatic:
const isOpen = createVar(false)
button({
  on: {
    click: () => {
      isOpen.value = !isOpen.value
    },
  },
})
```

Both work. `createVar` is slightly more ergonomic for values that are always changed via assignment. Plain `let` is fine for simple booleans where you prefer explicit control.

---

## Where createVar is used

`components/header.ts` uses it for the scroll state:

```ts
function createHeader() {
  const scrolled = createVar(false);

  window.addEventListener("scroll", () => {
    scrolled.value = window.scrollY > 20;  // setter → scheduleRender()
  }, { passive: true });

  return () =>
    nav({
      // re-renders automatically when scrolled.value changes:
      class: `sticky top-0${scrolled.value ? " shadow-md" : ""}`,
    }, [...]);
}
```

The scroll listener writes to `scrolled.value`. The setter calls `scheduleRender()`. The next animation frame calls `renderApp()`, which calls `routerView()`, which calls `createHeader`'s render function, which reads `scrolled.value` to produce the correct class name.

---

## Limitations

- **No fine-grained reactivity.** Writing to any `createVar` schedules a full app re-render — not just the component that owns the var. The entire view function runs, and `patchDOM` diffs the whole tree. For an app with many components and `memo()` usage, this is fast. For a very large app, it could be a bottleneck.
- **Module-level scope.** `_schedule` is a single module-level variable. All `createVar` instances share the same scheduler. There's no way to have a reactive var that updates a different scheduler.
- **No dependency tracking.** Unlike Vue's `ref()` or MobX, `createVar` does not track which render functions read it. Every write re-runs the entire view regardless of whether the changed value actually affects the output.
