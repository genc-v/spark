# Header Component — `components/header.ts`

`Header` is a worked example of a component that combines two local variables, imperative DOM manipulation, and the factory pattern. It renders the site navigation bar, a collapsible mobile menu, and a re-render visualizer toggle button.

```ts
import { Header } from '../components/header'

// inside a layout or page:
Header()
```

---

## What it renders

- A sticky `<nav id="app-nav">` with the site logo and desktop navigation links
- A "Rerenders" toggle button (desktop only) that enables/disables the `show-rerenders` visualizer
- A hamburger button (mobile only) that opens/closes the mobile menu
- A mobile dropdown with nav links and the rerenders toggle (conditionally rendered based on `menuOpen`)
- A drop shadow on the nav applied imperatively via `el.style.boxShadow` when the page is scrolled past 20px

---

## Local variable — `menuOpen`

```ts
let menuOpen = false
```

Tracks whether the mobile dropdown is open. Toggled by the hamburger button; calls `scheduleRender()` explicitly to queue a re-render.

```ts
button(
  {
    on: {
      click: () => {
        menuOpen = !menuOpen
        scheduleRender()
      },
    },
  },
  [menuOpen ? '✕' : '☰']
)
```

---

## Local variable — `rerenders`

```ts
let rerenders = document.body.classList.contains('show-rerenders')
```

Tracks whether the re-render visualizer is currently on. Initialised from the DOM class at factory time so it survives hot reloads. Toggled by `toggleRerenders`:

```ts
const toggleRerenders = () => {
  rerenders = !rerenders
  document.body.classList.toggle('show-rerenders', rerenders)
  scheduleRender()
}
```

Calling `toggleRerenders` both mutates the local variable AND sets/removes the `show-rerenders` class on `<body>`, which activates the `rerender-flash` CSS animation in `mount-dom.ts` and `patch-dom.ts`.

---

## Scroll shadow — imperative DOM manipulation

```ts
window.addEventListener(
  'scroll',
  () => {
    const el = document.getElementById('app-nav') as HTMLElement | null
    if (el)
      el.style.boxShadow =
        window.scrollY > 20 ? '0 1px 0 0 var(--c-border), 0 4px 24px rgba(0,0,0,0.25)' : ''
  },
  { passive: true }
)
```

The scroll handler manipulates the real DOM directly rather than going through the virtual DOM. It reads `window.scrollY`, finds the nav element by id, and sets `boxShadow` in-place. This is an intentional escape hatch — triggering a full re-render on every scroll event would be wasteful, so the shadow is applied imperatively without scheduling a render.

> **Note:** This listener is registered once inside the factory and is never removed. If the component were destroyed and remounted, a second listener would accumulate. See the "Scroll listener is never removed" drawback in `README.md`.

---

## Helper functions (defined inside the render function)

### `navLink(href, label)`

Builds a nav `<a>` element with active-link styling. Reads `state.route?.pathname` to determine whether the link is active:

```ts
const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
```

Active links get a bold, full-colour style; inactive links are dimmed.

### `rerendersBtn(fullWidth?)`

Builds the "Rerenders" toggle button. `fullWidth` is used in the mobile menu to stretch the button to full width. The button's colour scheme changes based on the `rerenders` local variable.

---

## Component key

```ts
export function Header() {
  return html.component('header', createHeader, {})
}
```

An explicit string key `"header"` keeps the factory closure alive across page navigations. Without it, auto-keys reset on every render and `createHeader` would be called again on each route change — resetting `menuOpen`, `rerenders`, and re-registering the scroll listener.

---

## Factory vs render function

| Phase                          | What runs                                                                                                | When            |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- | --------------- |
| `createHeader()`               | Creates `menuOpen`, `rerenders`, registers scroll listener, defines `toggleRerenders`                    | Once, on mount  |
| `renderFn(state, emit, props)` | Reads `menuOpen`, `rerenders`, `state.route?.pathname`; defines `navLink`, `rerendersBtn`; returns VNode | Every re-render |

---

## Flow

```
── first render ────────────────────────────────────────────────

PageLayout([...])
  └─ Header()
       └─ html.component("header", createHeader, {})
            └─ ComponentNode { key: "header", factory: createHeader }

mountDOM(ComponentNode, parentEl, ...)               [mount-dom.ts]
  └─ renderFn = createHeader()                       ← factory runs ONCE
       ├─ let menuOpen = false
       ├─ let rerenders = body.classList.has("show-rerenders")
       ├─ window.addEventListener("scroll", () => {  ← registered ONCE, never removed
       │    el.style.boxShadow = scrollY > 20 ? "..." : ""   ← direct DOM write
       │  }, { passive: true })
       └─ returns render function (closure over menuOpen + rerenders)
  └─ vdom.renderFn = renderFn
  └─ childVdom = renderFn(state, emit, {})           ← initial VNode produced
  └─ mountDOM(childVdom, ...)                        ← nav inserted into DOM


── user clicks hamburger ───────────────────────────────────────

click event on hamburger button
  └─ menuOpen = !menuOpen                            ← local variable flipped
  └─ scheduleRender()                               [utils/var.ts]
       └─ requestAnimationFrame(renderApp)           [app.ts]
            └─ renderFn(state, emit, {})             ← menuOpen now true
                 └─ html.fragment(nav, mobileDropdown)  ← dropdown now included
            └─ patchDOM diffs → mobile menu div mounted


── user clicks Rerenders button ────────────────────────────────

click event on rerenders button
  └─ toggleRerenders()
       ├─ rerenders = true
       ├─ document.body.classList.add("show-rerenders")  ← activates CSS flash
       └─ scheduleRender()
            └─ requestAnimationFrame(renderApp)
                 └─ renderFn reads rerenders → true → button styled as active


── user scrolls ────────────────────────────────────────────────

scroll event fires
  └─ el = document.getElementById("app-nav")
  └─ el.style.boxShadow = "0 1px 0 ..."            ← direct DOM write, no re-render


── navigation (route change) ───────────────────────────────────

emit("navigate", "/docs")
  └─ scheduleRender() → renderApp()
       └─ patchDOM reaches ComponentNode key="header"
            └─ newVdom.renderFn = oldVdom.renderFn   ← same closure (menuOpen/rerenders alive)
            └─ renderFn(state, emit, {})             ← state.route.pathname updated
                 └─ navLink("/docs") now has active styles
            └─ patchDOM diffs → active link class updated
```
