# Layouts & Pages

---

## `layouts/page.ts` — `PageLayout`

`PageLayout` is a plain function that wraps page content in the standard app shell: a `Header` at the top and a centered `<main>` below.

```ts
import { PageLayout } from '../layouts'

export default (_state, _emit) => PageLayout([h1(['Page title']), p(['Page content'])])
```

`PageLayout` takes an array of `VNode`s as its only argument and returns a single `div` containing the `Header` component and a `<main>` element.

It is a plain function, not a component factory, because it has no local state. All interactive and reactive behaviour in the shell lives inside `Header`.

---

## `layouts/not-found.ts` — `NotFound`

`NotFound` is the 404 fallback rendered by the router when no route matches the current URL.

```ts
export function NotFound() {
  return div([h1(['404']), p(["This page doesn't exist."]), a({ href: '/' }, ['← Go home'])])
}
```

It is passed to `createRouter` as the `notFound` option in `main.ts`. It receives `(state, emit, params)` like any page view, but in practice needs none of them.

---

## `layouts/docs.ts` — `DocsLayout`

`DocsLayout` is the two-column layout used by all documentation pages. It renders the `Header`, a `DocsSidebar` on the left, and a `<main>` on the right.

```ts
DocsLayout(children: VNode[], currentPath: string = '/docs')
```

| Parameter     | Description                                                                    |
| ------------- | ------------------------------------------------------------------------------ |
| `children`    | The page content to render in the main column                                  |
| `currentPath` | The current URL path, passed to `DocsSidebar` to highlight the active nav item |

```ts
export default (state, emit, params) =>
  DocsLayout([h1(['Mount DOM']), p(['...'])], '/docs/mount-dom')
```

---

## `components/sidebar.ts` — `DocsSidebar`

`DocsSidebar` renders the docs navigation tree. It is a plain function (no local state) that takes the current path and highlights the matching nav item.

```ts
DocsSidebar(currentPath: string) → VNode
```

The nav structure is defined as a static array of `NavGroup` objects (label + items) at the top of the file. Each item becomes an `<a>` element; the one whose `href` matches `currentPath` receives active styling.

---

## `layouts/index.ts` — barrel

All three layouts are re-exported from a single entry point:

```ts
import { PageLayout, NotFound, DocsLayout } from '../layouts'
```

---

## Pages

A page is a TypeScript file inside `pages/`. It exports a default view function that the router calls when its URL matches.

```ts
// pages/about.ts
import type { State } from '../interfaces'
import type { Emit } from '../src/index'
import { PageLayout } from '../layouts'

const { h1 } = html

export default (_state: State, _emit: Emit) => PageLayout([h1(['About'])])
```

### File naming

| File                 | URL         |
| -------------------- | ----------- |
| `pages/index.ts`     | `/`         |
| `pages/about.ts`     | `/about`    |
| `pages/settings.ts`  | `/settings` |
| `pages/blog/[id].ts` | `/blog/:id` |

### Dynamic params

Dynamic pages receive the matched URL segments in `params`:

```ts
// pages/blog/[id].ts
export default (_state, _emit, params) => PageLayout([h1([`Post #${params.id}`])])
```

### Adding a page

1. Create the file in `pages/` with the appropriate name
2. Export a default view function
3. Vite's `import.meta.glob` in `main.ts` picks it up automatically — no registration needed

---

## Flow

```
── page renders via router ─────────────────────────────────────

routerView(state, emit)                              [router.ts]
  └─ state._pageView(state, emit, state.route.params)
       │  (e.g. pages/index.ts default export)
       │
       └─ PageLayout([                               [layouts/page.ts]
            h1(["spark"]),
            p(["tiny abstract rendering dom"]),
          ])
            │
            └─ div({ class: "min-h-screen flex flex-col" }, [
                 Header(),                           [components/header.ts]
                   └─ html.component("header", createHeader, {})
                        └─ ComponentNode { key: "header", factory: createHeader }
                 main({ class: "..." }, [
                   h1(["spark"]),
                   p(["..."])
                 ])
               ])
                 └─ ElementNode returned as the page VNode

  ↓ returned to renderApp() → patchDOM(old, new, parentEl)      [patch-dom.ts]


── docs path ───────────────────────────────────────────────────

state._pageView(state, emit, { ... })                ← e.g. pages/docs/mount-dom.ts
  └─ DocsLayout([h1(["Mount DOM"]), ...], "/docs/mount-dom")
       └─ div([
            Header(),                                ← same component, key "header"
            div([
              DocsSidebar("/docs/mount-dom"),         ← "/docs/mount-dom" item highlighted
              main([h1([...]), ...])
            ])
          ])


── 404 path ────────────────────────────────────────────────────

routerView(state, emit)                              [router.ts]
  └─ state._pageView === null  (no route matched)
  └─ notFound(state, emit, {})                       ← NotFound called
       └─ returns div([h1(["404"]), p([...]), a([...])])
  └─ patchDOM replaces whatever was previously rendered
```
