# Router

`src/router.ts` implements file-based SPA routing. Each file under `pages/` becomes a route automatically. The router intercepts link clicks and browser back/forward, swapping the page view without a full page reload.

## Types

```ts
type RouteParams = Record<string, string>

// A page view function — like a regular view but also receives URL params
type PageView<S, R = any> = (state: S, emit: Emit<R>, params: RouteParams) => VNode

interface RouteDefinition {
  path: string // "/blog/:id"
  pattern: RegExp // /^\/blog\/([^/]+)$/
  paramNames: string[] // ["id"]
  view: PageView<any>
}

// Internal — added to app state by the router
interface Route {
  path: string // "/blog/:id"
  pathname: string // "/blog/42"  (the actual URL)
  params: RouteParams // { id: "42" }
}
```

---

## toRoutePath(filePath)

Converts a Vite glob file path into a URL route path.

```ts
export function toRoutePath(filePath: string): string {
  let route = filePath
    .replace(/^\.\/pages/, '') // strip the ./pages prefix
    .replace(/\.ts$/, '') // strip .ts extension
    .replace(/\/index$/, '') // /foo/index → /foo
    .replace(/\[(\w+)\]/g, ':$1') // [id] → :id
  return route || '/' // empty string (was /index) → "/"
}
```

```ts
toRoutePath('./pages/index.ts') // "/"
toRoutePath('./pages/about.ts') // "/about"
toRoutePath('./pages/blog/[id].ts') // "/blog/:id"
toRoutePath('./pages/docs/index.ts') // "/docs"
toRoutePath('./pages/docs/routing.ts') // "/docs/routing"
```

---

## compile(path)

Converts a route path with `:param` segments into a `RegExp` and a list of parameter names.

```ts
function compile(path: string): { pattern: RegExp; paramNames: string[] } {
  const paramNames: string[] = []
  const re = path.replace(/:(\w+)/g, (_, name) => {
    paramNames.push(name)
    return '([^/]+)' // match anything except /
  })
  return { pattern: new RegExp(`^${re}$`), paramNames }
}
```

```ts
compile('/')
// { pattern: /^\/$/, paramNames: [] }

compile('/blog/:id')
// { pattern: /^\/blog\/([^/]+)$/, paramNames: ["id"] }

compile('/docs/:section/:page')
// { pattern: /^\/docs\/([^/]+)\/([^/]+)$/, paramNames: ["section", "page"] }
```

Each `:param` becomes a named capture group `([^/]+)`. When `matchRoute` runs a URL against this pattern, the capture groups are matched against `paramNames` by position.

---

## buildRoutes(modules)

Converts the result of `import.meta.glob` into a sorted route table.

```ts
export function buildRoutes(
  modules: Record<string, { default: PageView<any> }>
): RouteDefinition[] {
  return Object.entries(modules)
    .map(([filePath, mod]) => {
      const path = toRoutePath(filePath)
      const { pattern, paramNames } = compile(path)
      return { path, pattern, paramNames, view: mod.default }
    })
    .sort((a, b) => {
      // Static routes first, dynamic routes last
      const aDyn = a.path.includes(':')
      const bDyn = b.path.includes(':')
      if (aDyn !== bDyn) return aDyn ? 1 : -1
      return 0
    })
}
```

The sort ensures that `/blog/new` (static) is tested before `/blog/:id` (dynamic). Without this, `/blog/new` would be incorrectly matched as `/blog/:id` with `params.id = "new"`.

---

## matchRoute(pathname, routes)

Iterates the route table in order and returns the first match.

```ts
function matchRoute(
  pathname: string,
  routes: RouteDefinition[]
): { def: RouteDefinition; params: RouteParams } | null {
  for (const def of routes) {
    const match = pathname.match(def.pattern)
    if (match) {
      const params: RouteParams = {}
      def.paramNames.forEach((name, i) => (params[name] = match[i + 1]))
      return { def, params }
    }
  }
  return null
}
```

```ts
// Given route: { pattern: /^\/blog\/([^/]+)$/, paramNames: ["id"] }
matchRoute('/blog/42', routes)
// → { def: blogRoute, params: { id: "42" } }

matchRoute('/nonexistent', routes)
// → null
```

`match[i + 1]` skips `match[0]` (the full match) and picks up capture groups starting at index 1.

---

## createRouter(config)

The main factory. Extends user state with router fields, creates the navigate reducer, wraps `createApp`, and wires navigation event listeners.

### State extension

```ts
type FullState = S & {
  route: Route | null // current matched route
  _pageView: PageView<S> | null // current page's view function
}

// Initial match on load:
const initial = matchRoute(window.location.pathname, routes)

const state: FullState = {
  ...userState,
  route: initial
    ? { path: initial.def.path, pathname: window.location.pathname, params: initial.params }
    : null,
  _pageView: initial ? initial.def.view : null,
}
```

### The navigate reducer

```ts
const navigate: Reducer<FullState, string> = (s, pathname) => {
  // Don't pushState if URL already matches (handles popstate / back-forward)
  if (window.location.pathname !== pathname) {
    window.history.pushState(null, '', pathname)
  }
  window.scrollTo(0, 0) // always scroll to top on navigation

  const matched = matchRoute(pathname, routes)
  return {
    ...s,
    route: matched ? { path: matched.def.path, pathname, params: matched.params } : null,
    _pageView: matched ? matched.def.view : null,
  }
}
```

> [!NOTE]
> `pushState` is skipped when `window.location.pathname === pathname`. This handles the `popstate` event (browser back/forward): the browser has already updated the URL by the time `popstate` fires, so calling `pushState` again would add a duplicate entry to the history stack.

### routerView

The wrapper view function passed to `createApp`. It reads `_pageView` from state and calls it, or falls back to the `notFound` handler.

```ts
function routerView(s: FullState, emit: Emit): VNode {
  if (s._pageView) {
    return s._pageView(s as unknown as S, emit, s.route?.params ?? {})
  }
  if (notFound) {
    return notFound(s as unknown as S, emit, {})
  }
  return hFragment([hString('404 — Not found')])
}
```

### The late-binding `appEmit` trick

```ts
let appEmit: Emit // declared before createApp

const app = createApp({ state, view: routerView, reducers: { ...userReducers, navigate } })

appEmit = app.emit // assigned after createApp returns
```

`navigate` is passed to `createApp` as a reducer, which means it's subscribed before `mount()`. But `navigate` is only ever called via `appEmit`, which is only called after `mount()` (from user interactions or the popstate listener). So the late assignment is safe — `appEmit` is always populated before it's used.

### Navigation event listeners

```ts
// Browser back/forward button
function onPopState() {
  window.scrollTo(0, 0)
  appEmit('navigate', window.location.pathname)
}

// Intercept <a> clicks for SPA navigation
function onLinkClick(e: MouseEvent) {
  const a = (e.target as Element).closest('a')
  if (!a) return
  const href = a.getAttribute('href')
  if (!href || !href.startsWith('/')) return // only handle internal links
  if (e.metaKey || e.ctrlKey || e.shiftKey) return // let "open in new tab" work
  e.preventDefault()
  appEmit('navigate', href)
}
```

`closest("a")` handles clicks on child elements inside a link (e.g., an `<img>` inside an `<a>`). The modifier key check respects the user's intent to open in a new tab — the default browser behavior is preserved in that case.

### mount / unmount

```ts
return {
  mount(el: HTMLElement) {
    app.mount(el)
    window.addEventListener('popstate', onPopState)
    document.addEventListener('click', onLinkClick)
  },
  unmount() {
    window.removeEventListener('popstate', onPopState)
    document.removeEventListener('click', onLinkClick)
    app.unmount()
  },
  scheduleRender: app.scheduleRender,
}
```

`scheduleRender` is re-exported so `connectVars` in `main.ts` can wire reactive variables to the router's render cycle.

---

## src/routes.ts

An alternative static route export, built at module load time.

```ts
const pages = import.meta.glob<{ default: PageView<any> }>('./pages/**/*.ts', { eager: true })

export const routes = buildRoutes(pages)
```

`main.ts` does the same thing inline. `routes.ts` exists as a convenience if you want to import the route table elsewhere (e.g., for generating a sitemap or nav structure) without re-running the glob.

---

## Full navigation flow

```
User clicks <a href="/docs/routing">
  → onLinkClick fires
  → not meta/ctrl/shift key → e.preventDefault()
  → appEmit("navigate", "/docs/routing")
      → dispatcher.dispatch("navigate", "/docs/routing")
          → navigate reducer runs:
              window.history.pushState(null, "", "/docs/routing")
              window.scrollTo(0, 0)
              matchRoute("/docs/routing") → { def, params }
              returns new state with route + _pageView updated
          → afterEveryCommand → scheduleRender()
              → requestAnimationFrame → renderApp()
                  → resetComponentIds()
                  → routerView(state) → calls _pageView(state, emit, params)
                  → patchDOM(oldVdom, newVdom) → DOM updated
  → Browser shows /docs/routing content without a page reload

User clicks browser Back button
  → popstate event fires
  → onPopState()
      → window.location.pathname is now "/docs" (browser already updated URL)
      → appEmit("navigate", "/docs")
          → navigate reducer: pathname === window.location.pathname → skip pushState
          → scheduleRender → DOM updated
```
