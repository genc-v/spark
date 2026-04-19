# State — `state/index.ts`

`state/index.ts` is the single source of truth for the application's initial state and reducers. Both are exported and consumed by `main.ts` when creating the router.

```ts
import type { State } from '../interfaces'

export const initialState: State = {}

export const reducers: Record<string, (s: State, payload?: unknown) => State> = {}
```

---

## `initialState`

The starting value of the application state. The router merges it with its own routing fields (`route`, `_pageView`) before passing the combined state to `createApp`.

Add fields here as the app grows:

```ts
export const initialState: State = {
  user: null,
  theme: 'dark',
}
```

`State` in `interfaces/index.ts` must be updated to match.

---

## `reducers`

A map of command names to pure reducer functions. Each reducer receives the current state and an optional payload and returns the next state.

```ts
export const reducers = {
  setTheme: (s: State, theme: 'dark' | 'light') => ({ ...s, theme }),
  clearUser: (s: State) => ({ ...s, user: null }),
}
```

`main.ts` passes `reducers` directly to `createRouter`, which forwards them to `createApp`. Components emit commands by name:

```ts
emit('setTheme', 'light')
emit('clearUser')
```

---

## Adding a new command

1. Add the field to `State` in `interfaces/index.ts` if needed
2. Update `initialState` with the default value
3. Add a reducer function to `reducers`
4. Call `emit("commandName", payload)` from a component

---

## Flow

```
── startup ─────────────────────────────────────────────────────

state/index.ts exports:
  initialState = {}
  reducers     = { setTheme, ... }

main.ts:
  createRouter({ state: { ...initialState }, reducers, routes, notFound })
    │
    └─ createApp({ state: { ...initialState, route, _pageView }, reducers })
         │
         ├─ for each key in reducers:
         │    dispatcher.subscribe(key, payload => {
         │      state = reducers[key](state, payload)
         │    })
         └─ state is now live


── runtime ─────────────────────────────────────────────────────

emit("setTheme", "light")
  └─ reducers.setTheme(state, "light")
       └─ returns { ...state, theme: "light" }
  └─ state = { ...state, theme: "light" }     ← new object, old state untouched
  └─ scheduleRender() → renderApp()
       └─ view(state, emit)                   ← view receives updated state
            └─ components read state.theme and render accordingly
```
