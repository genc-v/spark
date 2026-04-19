// router.ts -- File-based routing for Spark
//
// How it works, step by step:
//
// 1. ROUTE DISCOVERY (at build time)
//    Vite scans your src/pages/ folder using import.meta.glob.
//    Each file becomes a route:
//      src/pages/index.ts       -> /
//      src/pages/about.ts       -> /about
//      src/pages/blog/[id].ts   -> /blog/:id
//
// 2. ROUTE COMPILATION
//    Each route path is turned into a regex so we can match URLs against it.
//    "/blog/:id" becomes /^\/blog\/([^/]+)$/ with paramNames: ["id"]
//
// 3. URL MATCHING
//    When the user visits /blog/42, the router tests each regex.
//    It finds "/blog/:id" matches, extracts { id: "42" }, and picks
//    that page's view function.
//
// 4. NAVIGATION
//    When the user clicks <a href="/about">, the router intercepts it,
//    calls history.pushState (changes the URL without reloading), and
//    swaps the view. Browser back/forward fires popstate, which the
//    router also handles.
//
// 5. RENDERING
//    The matched page's view function is called with (state, emit, params).
//    Spark's patchDOM diffs the old vs new virtual DOM and updates only
//    what changed — same as any other state update.
//
// Example usage:
//
//   // src/pages/blog/[id].ts
//   import { html } from "../index";
//   const { div, h1 } = html;
//   export default (state, emit, params) => div([h1([`Post #${params.id}`])]);
//
//   // src/main.ts
//   import { createRouter } from "./router";
//   import { routes } from "./routes";
//   createRouter({ state: {}, routes }).mount(document.getElementById("app")!);

import { createApp } from './app'
import type { Emit, Reducer } from './app'
import { hFragment, hString } from './h'
import type { VNode } from './h'

// ── Types ──

export type RouteParams = Record<string, string>
export type PageView<S, R = any> = (state: S, emit: Emit<R>, params: RouteParams) => VNode

export interface RouteDefinition {
  path: string
  pattern: RegExp
  paramNames: string[]
  view: PageView<any>
}

interface Route {
  path: string
  pathname: string
  params: RouteParams
}

// ── Step 1: Convert file paths to route paths ──
// "./pages/blog/[id].ts" -> "/blog/:id"

export function toRoutePath(filePath: string): string {
  let route = filePath
    .replace(/^\.\/pages/, '')
    .replace(/\.ts$/, '')
    .replace(/\/index$/, '')
    .replace(/\[(\w+)\]/g, ':$1')
  return route || '/'
}

// ── Step 2: Compile route paths into regexes ──
// "/blog/:id" -> { pattern: /^\/blog\/([^/]+)$/, paramNames: ["id"] }

function compile(path: string): { pattern: RegExp; paramNames: string[] } {
  const paramNames: string[] = []
  const re = path.replace(/:(\w+)/g, (_, name) => {
    paramNames.push(name)
    return '([^/]+)'
  })
  return { pattern: new RegExp(`^${re}$`), paramNames }
}

// ── Step 3: Build the route table from Vite's glob result ──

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

// ── Step 4: Match a URL against the route table ──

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

// ── Step 5: createRouter — ties it all together ──

export function createRouter<S>(config: {
  state: S
  reducers?: Record<string, (state: S, payload?: any) => S>
  routes: RouteDefinition[]
  notFound?: PageView<S>
}) {
  const { state: userState, reducers: userReducers = {}, routes, notFound } = config

  // The router adds two fields to your state:
  //   route     - the current matched route (path, pathname, params)
  //   _pageView - the current page's view function
  type FullState = S & { route: Route | null; _pageView: PageView<S> | null }

  // Match the URL the user landed on
  const initial = matchRoute(window.location.pathname, routes)

  const state: FullState = {
    ...userState,
    route: initial
      ? {
          path: initial.def.path,
          pathname: window.location.pathname,
          params: initial.params,
        }
      : null,
    _pageView: initial ? initial.def.view : null,
  }

  // We need emit after createApp returns, but reducers are defined before.
  // This works because reducers only run after mount (on user interaction).
  let appEmit: Emit

  // The navigate reducer: matches the new URL and swaps the page view.
  // Also pushes to browser history (skipped for back/forward since the
  // browser already updated the URL before popstate fires).
  const navigate: Reducer<FullState, string> = (s, pathname) => {
    if (window.location.pathname !== pathname) {
      window.history.pushState(null, '', pathname)
    }
    window.scrollTo(0, 0)
    const matched = matchRoute(pathname, routes)
    return {
      ...s,
      route: matched ? { path: matched.def.path, pathname, params: matched.params } : null,
      _pageView: matched ? (matched.def.view as PageView<S>) : null,
    }
  }

  // The wrapper view: calls the current page's view, or shows 404
  function routerView(s: FullState, emit: Emit): VNode {
    if (s._pageView) {
      return s._pageView(s as unknown as S, emit, s.route?.params ?? {})
    }
    if (notFound) {
      return notFound(s as unknown as S, emit, {})
    }
    return hFragment([hString('404 — Not found')])
  }

  const app = createApp<FullState, Record<string, (s: FullState, p?: any) => FullState>>({
    state,
    view: routerView,
    reducers: {
      ...userReducers,
      navigate,
    } as Record<string, (s: FullState, p?: any) => FullState>,
  })

  appEmit = app.emit

  // ── Step 6: Listen for navigation events ──

  // Browser back/forward
  function onPopState() {
    window.scrollTo(0, 0)
    appEmit('navigate', window.location.pathname)
  }

  // Intercept <a> clicks for SPA navigation.
  // Any <a href="/something"> becomes a client-side route change.
  function onLinkClick(e: MouseEvent) {
    const a = (e.target as Element).closest('a')
    if (!a) return
    const href = a.getAttribute('href')
    if (!href || !href.startsWith('/')) return
    if (e.metaKey || e.ctrlKey || e.shiftKey) return // let open-in-new-tab work
    e.preventDefault()
    appEmit('navigate', href)
  }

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
}
