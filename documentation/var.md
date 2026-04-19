# Reactive Variables — `utils/var.ts`

`utils/var.ts` provides reactive variables that automatically trigger a re-render when their value changes. They are designed for state that lives outside the global `emit`/reducer cycle — typically component-local state that still needs to update the UI.

---

## `createVar<V>(initial)`

Creates a reactive variable with an initial value. Reading `.value` returns the current value. Writing `.value` sets it and schedules a re-render — **unless the new value is strictly equal (`===`) to the current value**, in which case nothing happens.

```ts
import { createVar } from '../utils/var'

const count = createVar(0)

count.value // → 0
count.value = 5 // sets value and queues a re-render
count.value // → 5
count.value = 5 // same value — no re-render scheduled
```

The re-render is scheduled via the same `scheduleRender` function the router exposes — which means it goes through `requestAnimationFrame` and is batched with any other pending updates.

> Note: the guard uses `===`, not `Object.is`. This means `NaN` never short-circuits (because `NaN !== NaN`), and `+0`/`-0` are treated as equal (because `+0 === -0`).

---

## `scheduleRender()`

Manually queues a re-render. Use this alongside plain `let` local variables when you want to control exactly when the UI updates:

```ts
import { scheduleRender } from '../utils/var'

function createToggle() {
  let on = false

  return (_state, _emit, _props) =>
    button(
      {
        on: {
          click: () => {
            on = !on
            scheduleRender() // queue the update
          },
        },
      },
      [on ? 'on' : 'off']
    )
}
```

---

## `connectVars(schedule)`

Wires the render schedule function into this module. Called once in `main.ts` after the router is created:

```ts
connectVars(router.scheduleRender)
```

Until `connectVars` is called, `createVar` assignments and `scheduleRender()` calls are silently ignored (the internal `_schedule` is `null`). This is safe in practice because no user interaction can happen before `mount`.

---

---

## Flow

```
── startup ─────────────────────────────────────────────────────

main.ts:
  router = createRouter(...)
  connectVars(router.scheduleRender)                 [utils/var.ts]
    └─ _schedule = router.scheduleRender             ← wired once


── createVar in a component factory ────────────────────────────

createHeader()                                       [components/header.ts]
  ├─ let menuOpen = false                            ← plain local variable
  └─ const scrolled = createVar(false)
       └─ _val = false
          returns { get value(), set value(v) }


── reactive variable written ────────────────────────────────────

scroll event fires:
  scrolled.value = window.scrollY > 20
    ├─ _val = true                                   ← value stored
    └─ _schedule?.()                                 ← scheduleRender called
         └─ isRenderPending guard in createApp
            requestAnimationFrame(renderApp)          [app.ts]
              └─ renderFn(state, emit, props)
                   └─ reads scrolled.value           → true
                        └─ nav gets "shadow-md" class


── plain local variable written ────────────────────────────────

button click:
  menuOpen = !menuOpen                               ← value stored, nothing else happens
  scheduleRender()                                   [utils/var.ts] ← must call manually
    └─ requestAnimationFrame(renderApp)
         └─ renderFn reads menuOpen
              └─ menu conditionally rendered
```

## Relationship to global state

`createVar` and `scheduleRender` are for **local**, **transient** UI state — things like whether a dropdown is open, whether the page has been scrolled, or the current value of an input before it's committed. They should not hold state that needs to survive navigation or be read by other parts of the app. For shared, persistent state use `initialState` and `reducers`.
