# Project Setup

How the framework starts from zero. Three files are involved before any framework code runs: `index.html`, `package.json`, and `main.ts`. This page traces each one in detail.

## index.html

`index.html` is the only file the browser loads directly. Vite uses it as the build root — everything else is discovered from the `<script>` tag inside it.

```html
<!doctype html>
<html lang="en" class="dark">
  <head>
    <title>Spark — Tiny Fast Virtual DOM</title>
    <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
    <!-- CSS variables + animations defined here -->
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/main.ts"></script>
  </body>
</html>
```

### class="dark" on `<html>`

The html element starts with `class="dark"`. The style block defines two sets of CSS custom properties: `:root` (light) and `.dark` (dark). Every color in the framework references these variables — `var(--c-bg)`, `var(--c-accent)`, etc. Toggling the `dark` class on `<html>` switches the entire theme instantly with no JavaScript.

```css
:root {
  --c-bg: #ffffff;
  --c-text: #1a1a2e;
  --c-accent: #7c3aed;
  --c-dim: #6b6b80;
  --c-border: #e0e0e8;
  --c-ok: #22c55e;
  --c-err: #ef4444;
  --c-warn: #f59e0b;
  --c-link: #7c3aed;
}
.dark {
  --c-bg: #09090b;
  --c-text: #e4e4ed;
  --c-accent: #8b5cf6;
  --c-dim: #7e7e96;
  --c-border: #1e1e28;
  --c-ok: #4ade80;
  --c-err: #f87171;
  --c-warn: #fbbf24;
  --c-link: #a78bfa;
}
```

### Tailwind CDN

Tailwind is loaded from CDN using the browser build. No PostCSS config, no build step for CSS — the browser version scans HTML and JS for class names and generates styles on the fly. For production, swap in the Vite plugin.

### `<div id="app">`

This is the mount point. `main.ts` calls `router.mount(document.getElementById("app")!)` and the entire virtual DOM tree is rendered inside it. The div starts empty — the framework populates it on first render.

### `<script type="module" src="/main.ts">`

Vite intercepts this request. In development it compiles `main.ts` and all its imports on-demand, serving them as native ES modules. In production, `vite build` bundles everything into optimized static files via Rollup.

### Animation utilities

The style block defines keyframe animations and helper classes used throughout the UI:

```css
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.anim-fade {
  animation: fadeIn 0.5s ease-out both;
}
.anim-up {
  animation: slideUp 0.55s ease-out both;
}
.anim-scale {
  animation: scaleIn 0.4s ease-out both;
}

/* Staggered delays for cascade animations */
.d1 {
  animation-delay: 0.08s;
}
.d2 {
  animation-delay: 0.16s;
}
/* ... up to .d6 at 0.48s */
```

### Rerender debug mode

A built-in visual debugger. When `document.body` has the class `"show-rerenders"`, every newly created or patched DOM element gets a `rerender-flash` class that triggers a yellow pulse animation. Add the class in DevTools to see exactly which nodes the framework is touching on each render.

```css
@keyframes rerender-pulse {
  0% {
    box-shadow: inset 0 0 0 2px rgba(234, 179, 8, 0.8);
    background: rgba(234, 179, 8, 0.15);
  }
  100% {
    box-shadow: inset 0 0 0 2px transparent;
    background: transparent;
  }
}
body.show-rerenders .rerender-flash {
  animation: rerender-pulse 0.4s ease-out;
}
```

---

## package.json

No runtime dependencies. The framework runs as plain TypeScript compiled by Vite.

```json
{
  "name": "spark",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "devDependencies": {
    "typescript": "~6.0.2",
    "vite": "^8.0.4",
    "ts-morph": "^28.0.0"
  }
}
```

`tsc && vite build` runs the TypeScript type-checker first (fails the build on type errors), then bundles with Rollup. `ts-morph` is present only for code-generation utilities and is not used at runtime.

---

## main.ts

The first TypeScript file that runs. It wires the router, state, and reactive variables together and mounts the app into the DOM.

```ts
import { createRouter, buildRoutes } from './src/router'
import type { PageView } from './src/router'
import { initialState, reducers } from './state'
import { NotFound } from './layouts'
import { connectVars } from './utils/var'

// 1. Discover all page modules at build time
const pages = import.meta.glob<{ default: PageView<any> }>('./pages/**/*.ts', { eager: true })

// 2. Compile file paths into route definitions
const routes = buildRoutes(pages)

// 3. Create the router (wraps createApp internally)
const router = createRouter({
  state: { ...initialState },
  reducers,
  routes,
  notFound: NotFound,
})

// 4. Connect reactive variables to the render scheduler
connectVars(router.scheduleRender)

// 5. Mount — triggers the first render
router.mount(document.getElementById('app')!)
```

### import.meta.glob

A Vite-specific feature. At build time, Vite scans the filesystem for all files matching the glob pattern and replaces the expression with an object mapping each file path to its module exports. With `{ eager: true }`, all modules are imported immediately (synchronously) rather than lazily returning Promises.

```ts
// What Vite produces from import.meta.glob at build time:
const pages = {
  './pages/index.ts': { default: IndexPage },
  './pages/docs/index.ts': { default: DocsIndexPage },
  './pages/docs/virtual-dom.ts': { default: VirtualDomPage },
  // ... every .ts file found under pages/
}
```

### buildRoutes(pages)

Converts the glob object into a sorted route table. Each file path is transformed into a URL path — dynamic segments like `[id]` become `:id`, and `index.ts` files become `/`. See the [Router](/docs/routing) page for the full algorithm.

### connectVars(router.scheduleRender)

This single call wires the reactive variable system to the render cycle. After it runs, any `createVar()` setter calls `router.scheduleRender()`, queuing a re-render via `requestAnimationFrame`. Without it, reactive variables silently update values but never redraw the UI.

> [!WARNING]
> `connectVars` must be called after `createRouter` returns but before any user interaction — otherwise reactive vars set during early initialization won't trigger renders.

### router.mount(el)

Kicks off the first render: matches the current URL to a route, calls the matched page's view function, calls `mountDOM` to create real DOM nodes, and attaches `popstate` and `click` listeners for SPA navigation.

---

## Boot Flow

Every step in order, from browser request to first paint:

```
Browser requests /
  → Vite intercepts, serves index.html
  → <div id="app"> and <script src="/main.ts"> parsed
  → Vite compiles main.ts on demand (dev) or serves bundle (prod)
  → import.meta.glob resolves all page modules
  → buildRoutes(pages) → RouteDefinition[]
  → createRouter({ state, reducers, routes })
      internally creates Dispatcher + createApp
  → connectVars(router.scheduleRender)
  → router.mount(#app)
      matchRoute(window.location.pathname)
      view(state, emit) → initial VNode tree
      mountDOM(vdom, #app) → real DOM created
  → Browser paints first frame
```
