# spark — Documentation

**spark** (Tiny Fast Virtual DOM) is a minimal frontend framework written in TypeScript with zero dependencies. It implements a virtual DOM, a state/reducer system, file-based routing, and a component model — all in roughly 500 lines of source code. The goal is a codebase small enough to read in an afternoon and complete enough to build real UIs with.

---

## What is implemented

| Piece              | What it does                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Virtual DOM        | Plain JS objects (`VNode`) describe the UI tree. The real DOM is never touched directly.                                             |
| Mounting           | `mountDOM` walks a VNode tree once and creates real DOM nodes from scratch                                                           |
| Reconciliation     | `patchDOM` diffs old vs new VNode trees and applies only the changes that are necessary                                              |
| Teardown           | `destroyDOM` removes nodes and cleans up event listeners to prevent leaks                                                            |
| Array diff         | `arraysDiffSequence` computes the minimum add/remove/move sequence to transform one children list into another                       |
| Dispatcher         | A simple pub/sub event bus that routes `emit("command")` calls to reducer functions                                                  |
| App                | `createApp` wires state + reducers + view into a self-contained update loop                                                          |
| Router             | `createRouter` + `buildRoutes` implement file-based SPA routing backed by `import.meta.glob`                                         |
| Components         | A factory-function model: setup code runs once, the returned render function runs every update                                       |
| Reactive variables | `createVar` from `utils/var.ts` auto-schedules re-renders when a variable is written to                                              |
| Memo               | `memo()` wraps a component and returns the same VNode reference when props haven't changed, short-circuiting the entire subtree diff |

---

## Why it works

**Immutable state + pure reducers.** State is never mutated directly. Each `emit` call runs a reducer that returns a brand-new state object. This makes it trivial to compare old and new state and to reason about what changed.

**VNode trees are cheap.** A VNode is just a plain JS object. Creating a whole new tree on every render costs very little. The expensive part — real DOM manipulation — is minimised by only applying diffs.

**Reference equality as a fast path.** `patchDOM` checks `oldVdom === newVdom` before doing anything else. If `memo()` returns the same object reference, the entire subtree is skipped in a single comparison. Large static parts of the UI have zero patch cost.

**Closures for component state.** JavaScript closures are a natural fit for component-local state. The factory runs once, creates the closure, and the render function that closes over it is reused forever. No external state management, no hooks, no special syntax.

**`requestAnimationFrame` batching.** Multiple `emit` calls in the same event handler collapse into a single re-render scheduled on the next frame. The `isRenderPending` flag in `createApp` prevents duplicate frames.

---

## Drawbacks

**O(n) child diffing.** `patchChildren` passes `vnodeKey` to `arraysDiffSequence`, which pre-builds a `Set` from the new children for O(1) removal checks and uses key comparison in `findIndexFrom` for O(1) move lookups. The algorithm is O(n) for unique-keyed children and O(n × max_duplicates) for unkeyed children of the same tag (e.g. multiple plain `<li>` elements), which degrades gracefully.

**Key-aware diffing.** `patchChildren` passes `vnodeKey` to `arraysDiffSequence`, so every VNode has an identity key. Elements with an explicit `key` prop are matched by identity and reorder with minimum DOM moves. Elements without an explicit `key` share a tag-based key (`\x00e:div`) and are matched positionally among siblings of the same type — equivalent to the old position-based behaviour for those items. No special setup needed; the key prop is optional and composable.

**Scroll listener is never removed.** `createHeader` attaches a `scroll` event listener inside the factory. If the component is destroyed and remounted, a second listener is added. The framework has no lifecycle `onUnmount` hook to clean this up. The scroll handler also writes to the real DOM directly (`el.style.boxShadow`) rather than going through the virtual DOM — intentional for performance, but an escape hatch that bypasses the normal render cycle.

**No server-side rendering.** There is no `renderToString` path. The framework assumes it runs in a browser with a real DOM.

**No concurrent or async rendering.** All rendering is synchronous within a single `requestAnimationFrame` callback. Large renders block the main thread.

**No error boundaries.** A throw inside a view function or reducer will crash the whole app with no recovery path.

**TypeScript generics can be verbose.** Fully typed `Emit<typeof reducers>` requires carrying the reducers type through every view function signature. Most pages just use the loose `Emit` (defaults to `any`) to avoid the boilerplate.

---

## Compared to other frameworks

### React

React and spark share the same core idea: a virtual DOM, a one-way data flow, and a reconciliation pass on every state change. The key differences:

|                 | spark                                                                                  | React                                                                      |
| --------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| State model     | Global state + pure reducers (like Redux)                                              | Local `useState` / `useReducer` per component                              |
| Component model | Factory function (runs once) + render function                                         | Function component (runs on every render), hooks maintain state externally |
| Reconciliation  | Key-aware O(n): explicit `key` = identity match; no `key` = tag-based positional match | Fibre-based, keyed, interruptible (concurrent mode)                        |
| Side effects    | Manual (`scheduleRender()`, event listeners in factory)                                | `useEffect` with dependency arrays                                         |
| Bundle size     | ~500 lines of source                                                                   | ~45 kB minified                                                            |
| SSR             | No                                                                                     | Yes (`renderToString`)                                                     |

The factory model in spark is closer to React class components (constructor = factory, render method = render function) than to function components with hooks.

### Vue

Vue's reactivity system is the closest conceptual cousin to spark's `createVar`. Vue 3's `ref()` and spark's `createVar` both wrap a value and trigger re-renders on write. Vue takes it further with a fine-grained dependency tracker — only the components that read a specific ref re-render. spark re-renders the whole tree.

Vue also has a template compiler that produces optimised VNode creation code, skipping static subtrees entirely at the AST level rather than at runtime via `memo`.

### Svelte

Svelte compiles components to imperative DOM update code — there is no virtual DOM at runtime. Svelte's output is much faster for updates and much smaller in bundle size. The trade-off is a compile step and a custom language (`.svelte` files). spark has no compile step and is plain TypeScript.

### Vanilla JS

Compared to writing vanilla DOM code, spark's main benefit is that the view is always a pure function of state. There is no imperative "find this element and update its text" code scattered across event handlers. The downside is the overhead of building a VNode tree on every render even when most of it hasn't changed — vanilla code can target exactly the element that needs updating.

---

## What this documentation covers

Each topic below has its own file in this folder. Topics without a file yet are unchecked.

### Core — Virtual DOM

- [x] `h.ts` — VNode types (`TextNode`, `ElementNode`, `FragmentNode`, `ComponentNode`), constructors (`h`, `hString`, `hFragment`, `hComponent`), and `extractChildren`
- [x] `html.ts` — The `html` proxy: shorthand builders for every HTML tag, plus `html.fragment`, `html.text`, and `html.component`
- [x] `mount-dom.ts` — First render: walking a VNode tree and creating real DOM nodes
- [x] `patch-dom.ts` — Reconciliation: diffing old vs new VNode trees and applying the minimum set of changes to the real DOM
- [x] `destroy-dom.ts` — Teardown: removing DOM nodes and cleaning up event listeners
- [x] `diff.ts` — The array diff algorithm that powers child reconciliation (`arraysDiffSequence`, `arraysDiff`, the four operations: add / remove / move / noop)

### Core — Application

- [x] `dispatcher.ts` — The event bus: `subscribe`, `afterEveryCommand`, `dispatch`
- [x] `app.ts` — `createApp`: wiring state, reducers, and a view function together; `mount` / `unmount`; the `Emit` and `PayloadOf` types; batched rendering via `requestAnimationFrame`
- [x] `memo.ts` — `memo()`: skipping re-renders with shallow prop equality; how returning the same VNode reference short-circuits `patchDOM`

### Routing

- [x] `router.ts` — `createRouter` and `buildRoutes`: file-based routing, URL matching, `navigate` reducer, SPA link interception, browser back/forward

### State

- [x] `state/index.ts` — Application state: `initialState` and `reducers`
- [x] `interfaces/index.ts` — Shared TypeScript types: the `State` interface

### Components & Reactivity

- [x] Component pattern — The factory function model: why `factory()` is called once on mount and the returned render function is reused on every update; local state via closure
- [x] `utils/var.ts` — Reactive variables: `createVar`, `scheduleRender`, `connectVars`

### Layouts & Pages

- [x] `layouts/page.ts` — `PageLayout`: the page wrapper layout
- [x] `layouts/not-found.ts` — `NotFound`: the 404 fallback
- [x] Pages — File-based page structure: what a page module exports and how the router picks it up
- [x] `components/header.ts` — `Header`: a worked example of a component with local state and a reactive variable

### TypeScript Reference

- [x] Types reference — All exported types across the framework: `VNode`, `ElementProps`, `Emit`, `ViewFn`, `Reducer`, `PayloadOf`, `RouteDefinition`, `RouteParams`, `PageView`
