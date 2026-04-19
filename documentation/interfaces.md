# Interfaces — `interfaces/index.ts`

`interfaces/index.ts` holds shared TypeScript types used across pages, components, and layouts. Currently it defines the `State` interface — the shape of the application's global state.

```ts
export interface State {}
```

---

## `State`

`State` is the single type that describes everything in `initialState`. It is referenced by:

- `state/index.ts` — to type `initialState` and the reducer signatures
- `layouts/page.ts` — passed through to components that need it
- `components/header.ts` — received by the render function even if unused
- Page modules — typed as the first argument of the default export view function

---

## Adding state fields

Extend `State` as the app grows:

```ts
export interface State {
  theme: 'dark' | 'light'
  user: { name: string } | null
}
```

Then update `initialState` in `state/index.ts` to include matching defaults. TypeScript will error on any reducer or view that accesses a field not declared here.

---

## Domain types

Add non-state domain types here too — any type shared across more than one file belongs in this module rather than being redeclared in each file:

```ts
export interface Todo {
  id: number
  text: string
  done: boolean
}
```

---

## Flow

`interfaces/index.ts` contains only TypeScript types — it emits no JavaScript at runtime. The flow is purely a compile-time concern.

```
interfaces/index.ts
  exports: State, Todo, ...              ← type-only, erased at build time

state/index.ts
  imports: State
  uses: initialState: State = {}         ← TypeScript checks shape at compile time
         reducers: Record<string, (s: State, ...) => State>

components/header.ts
  imports: State
  uses: render function signature (_state: State, ...)  ← type checking only

pages/index.ts
  imports: State
  uses: default export (_state: State, _emit: Emit)     ← type checking only
```

At runtime all these imports are gone. `State` only exists to let TypeScript catch mismatches between what `initialState` contains, what reducers return, and what views read.
