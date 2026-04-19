# Router — `router.ts`

The router implements file-based SPA routing. Pages live in `pages/` and each file becomes a route automatically. Navigation changes the URL without a page reload, swaps the active page view, and triggers a re-render through the normal state update cycle.

---

## Setup

```ts
// main.ts
import { createRouter, buildRoutes } from './src/router'

const pages = import.meta.glob('./pages/**/*.ts', { eager: true })
const routes = buildRoutes(pages)

const router = createRouter({ state, reducers, routes, notFound: NotFound })
router.mount(document.getElementById('app')!)
```

---

## File → route mapping

`buildRoutes` converts Vite's glob result into a route table. The file path is turned into a URL path by `toRoutePath`:

| File                 | Route       |
| -------------------- | ----------- |
| `pages/index.ts`     | `/`         |
| `pages/about.ts`     | `/about`    |
| `pages/blog/[id].ts` | `/blog/:id` |

Dynamic segments use `[param]` in the filename and become `:param` in the route pattern. Static routes are sorted before dynamic ones so `/blog/new` matches before `/blog/:id`.

---

## Page module shape

Each page file exports a default view function:

```ts
// pages/about.ts
import type { State } from '../interfaces'
import type { Emit } from '../src/index'
import type { RouteParams } from '../src/router'

export default (state: State, emit: Emit, params: RouteParams) => div(['About page'])
```

`params` contains any dynamic segments extracted from the URL:

```ts
// pages/blog/[id].ts
export default (state, emit, params) => div([`Post #${params.id}`])
// /blog/42 → params = { id: "42" }
```

---

## `createRouter(config)`

```ts
createRouter({
  state,
  reducers?,
  routes,
  notFound?,
})
```

Wraps `createApp` internally. It augments your state with two fields:

| Field       | Description                                                 |
| ----------- | ----------------------------------------------------------- |
| `route`     | `{ path, pathname, params }` for the current URL, or `null` |
| `_pageView` | The matched page's view function, or `null`                 |

And registers one built-in reducer:

### `navigate` reducer

```ts
emit('navigate', '/about')
```

Calls `history.pushState` (if the URL is different), scrolls to top, matches the new URL against the route table, and updates `route` and `_pageView` in state. The view re-renders automatically because state changed.

---

## Navigation

### Link clicks

The router intercepts all `<a href="...">` clicks on the document. If the href starts with `/` and no modifier key is held (Ctrl, Meta, Shift — for open-in-new-tab), it prevents the default browser navigation and calls `emit("navigate", href)` instead.

Any `<a>` tag in any component automatically becomes a client-side navigation link — no special component needed.

### Browser back / forward

The router listens for `popstate`. When the browser fires it (user pressed back or forward), `onPopState` calls `window.scrollTo(0, 0)` then `emit("navigate", window.location.pathname)`. The browser already updated the URL before `popstate` fires, so the `navigate` reducer skips the `pushState` call. The reducer also calls `window.scrollTo(0, 0)` itself, so scroll-to-top happens twice on back/forward navigation — once in `onPopState` and once in the reducer. This is a minor redundancy with no visible effect.

---

## `createRouter` return value

```ts
{
  mount(el: HTMLElement): void
  unmount(): void
  scheduleRender(): void  // exposed so reactive vars can trigger re-renders
}
```

`scheduleRender` is passed to `connectVars` in `main.ts` so that `createVar` updates trigger re-renders through the same batched `requestAnimationFrame` path as `emit`.

---

## URL matching internals

Each route path is compiled into a regex with named capture groups:

```
/blog/:id  →  /^\/blog\/([^/]+)$/  with paramNames: ["id"]
```

`matchRoute` tests each pattern in order (static first, dynamic last) and extracts params from the match groups. The first match wins.

---

## Flow

```
── startup (main.ts) ───────────────────────────────────────────

import.meta.glob("./pages/**/*.ts", { eager: true })
  └─ Vite scans filesystem at build time → { "./pages/index.ts": module, ... }

buildRoutes(pages)
  └─ for each [filePath, mod] in pages:
       toRoutePath("./pages/blog/[id].ts") → "/blog/:id"
       compile("/blog/:id") → { pattern: /^\/blog\/([^/]+)$/, paramNames: ["id"] }
       returns RouteDefinition[]  (static routes sorted first)

createRouter({ state, reducers, routes, notFound })
  ├─ matchRoute(window.location.pathname, routes)  ← match current URL on load
  ├─ augments state: { ...state, route: {...}, _pageView: matchedView }
  ├─ createApp({ state: fullState, view: routerView, reducers: { ...reducers, navigate } })
  └─ returns { mount, unmount, scheduleRender }

connectVars(router.scheduleRender)                 [utils/var.ts]
router.mount(document.getElementById("app")!)
  ├─ app.mount(el)                                 [app.ts] → mountDOM
  ├─ window.addEventListener("popstate", onPopState)
  └─ document.addEventListener("click", onLinkClick)


── navigation (user clicks <a href="/about">) ──────────────────

onLinkClick(event)
  ├─ a = event.target.closest("a")
  ├─ href = "/about"  (starts with "/", no modifier keys)
  ├─ event.preventDefault()
  └─ appEmit("navigate", "/about")
       │
       └─ navigate reducer runs:
            ├─ window.history.pushState(null, "", "/about")  ← URL updated
            ├─ window.scrollTo(0, 0)
            ├─ matchRoute("/about", routes) → { def, params }
            └─ returns { ...state, route: { path, pathname, params },
                         _pageView: aboutPageView }
       │
       └─ afterEveryCommand → scheduleRender → requestAnimationFrame
            └─ renderApp()
                 └─ routerView(state, emit)
                      └─ state._pageView(state, emit, state.route.params)
                           └─ about page VNode tree
                 └─ patchDOM(oldVdom, newVdom, parentEl)     [patch-dom.ts]


── browser back/forward ────────────────────────────────────────

window popstate fires
  └─ onPopState()
       ├─ window.scrollTo(0, 0)           ← scroll before emit
       └─ appEmit("navigate", window.location.pathname)
            └─ navigate reducer runs:
                 ├─ pushState skipped      ← pathname already matches
                 ├─ window.scrollTo(0, 0)  ← scrolled a second time (navigate always scrolls)
                 ├─ matchRoute(...)
                 └─ returns updated state
```
