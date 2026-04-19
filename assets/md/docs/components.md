# Component Model

Components in this framework are **factory functions**. The factory runs once on first mount and returns a render function. The render function runs on every update. This gives you closure-based local state with no special syntax.

## The Pattern

```ts
// A component factory
function createCounter() {
  // ── FACTORY BODY ── runs ONCE on mount ──────────────────────────────
  let count = 0 // local state lives in this closure forever

  // ── RENDER FUNCTION ── runs on EVERY update ──────────────────────────
  return (_state: any, _emit: any, _props: any) =>
    html.div({ class: 'counter' }, [
      html.span({}, [String(count)]),
      html.button(
        {
          on: {
            click: () => {
              count++
              scheduleRender() // tell the framework to re-render
            },
          },
        },
        ['+']
      ),
    ])
}

// Using the component:
html.component(createCounter, {})
// or equivalently:
hComponent(createCounter, {})
```

The factory body is a constructor. Anything you set up there — event listeners, reactive variables, timers — persists for the lifetime of the component. The returned function is a render function that reads from the closure and returns a VNode tree.

---

## Creating a ComponentNode

`html.component(factory, props)` creates a `ComponentNode` VNode. The factory is **not** called at this point — it's just stored on the VNode.

```ts
// html.component calls hComponent internally:
export function hComponent(keyOrFactory, factoryOrProps?, props?) {
  if (typeof keyOrFactory === 'string') {
    // Named key: hComponent("my-key", factory, props)
    return { type: 'component', key: keyOrFactory, factory: factoryOrProps, props }
  } else {
    // Auto key: hComponent(factory, props)
    return {
      type: 'component',
      key: `__c_${componentIdCounter++}`,
      factory: keyOrFactory,
      props: factoryOrProps || {},
    }
  }
}
```

---

## Component Keys

The key is used by `patchDOM` to decide whether an old and new `ComponentNode` are "the same component" that should be reused.

### Auto keys (`__c_0`, `__c_1`, ...)

Auto keys are assigned sequentially during each render. `resetComponentIds()` is called before every `view()` call, so the counter starts from 0 each time. As long as the same components appear in the same order, their keys match across renders and local state is preserved.

```ts
// Render 1:           Render 2:
// __c_0: Header       __c_0: Header    ← same key → reused
// __c_1: Sidebar      __c_1: Sidebar   ← same key → reused
// __c_2: Counter      __c_2: Counter   ← same key → reused
```

> [!WARNING]
> If you conditionally add a component above another, auto-keys shift and the components below get new keys — triggering a destroy+remount and losing local state. Use named keys to prevent this.

### Named keys

```ts
html.component('main-nav', createNavigation, {})
// key = "main-nav" — stable regardless of render order
```

Named keys survive reordering. Use them when:

- The component has important local state (scroll position, open/close state)
- Other components may be added or removed around it
- The component should never be remounted unnecessarily

---

## First Mount — createComponentNode

When `mountDOM` encounters a `ComponentNode`, it calls `createComponentNode`:

```ts
function createComponentNode(vdom, parentEl, index?, state?, emit?) {
  const renderFn = vdom.factory() // factory called ONCE
  vdom.renderFn = renderFn // cache it

  const childVdom = renderFn(state, emit, vdom.props) // first render
  vdom.renderedVNode = childVdom

  mountDOM(childVdom, parentEl, index, state, emit) // mount result
  vdom.el = childVdom.el // bubble up el reference
}
```

After this, `vdom.renderFn` holds the render function for all future updates.

---

## Updates — patchDOM for COMPONENT

On every render cycle, `patchDOM` encounters the new `ComponentNode` and checks if it matches the old one (by key). If it does:

```ts
case DOM_TYPES.COMPONENT: {
  newVdom.renderFn = oldVdom.renderFn;  // transfer the cached render function
  const newChildVdom = newVdom.renderFn!(state, emit, newVdom.props);
  newVdom.renderedVNode = patchDOM(
    oldVdom.renderedVNode!,
    newChildVdom,
    parentEl,
    state,
    emit,
  );
  newVdom.el = newVdom.renderedVNode.el;
  return newVdom;
}
```

The factory is **not called again**. The closure (local state) is preserved because only the `renderFn` reference is transferred. The render function is called with new `state`, `emit`, and `props`, and its output is diffed against the old rendered tree.

---

## Destruction — removeComponentNode

```ts
function removeComponentNode(vdom: ComponentNode) {
  if (vdom.renderedVNode) {
    destroyDOM(vdom.renderedVNode) // destroy the rendered tree
  }
  delete vdom.renderFn // release the closure
  delete vdom.renderedVNode
}
```

After destruction, the factory's closure becomes eligible for garbage collection (assuming nothing else holds a reference).

---

## Props

Props are passed as the third argument to the render function. They're just a plain object.

```ts
// Creating with props:
html.component('user-card', createUserCard, { name: 'Alice', role: 'admin' })

// Reading in the factory:
function createUserCard() {
  return (_state: any, _emit: any, props: { name: string; role: string }) =>
    html.div({}, [html.span({}, [props.name]), html.span({ class: 'badge' }, [props.role])])
}
```

> [!NOTE]
> Props are not reactive by default. If a prop changes between renders, the render function will be called with the new props value — but there's no diff on props themselves. The render function is simply called every time the global state updates.

---

## Local State via Closure

Any variable in the factory body is local state. It persists across renders because the closure lives as long as the component is mounted.

```ts
function createDropdown() {
  let isOpen = false // local boolean state

  return (_s: any, _e: any) =>
    html.div({ class: 'dropdown' }, [
      html.button(
        {
          on: {
            click: () => {
              isOpen = !isOpen
              scheduleRender() // trigger re-render
            },
          },
        },
        [isOpen ? 'Close' : 'Open']
      ),
      isOpen ? html.div({ class: 'menu' }, ['...menu content...']) : null,
    ])
}
```

`scheduleRender()` from `utils/var.ts` triggers a re-render. Alternatively, use `createVar` from `utils/var.ts` for reactive local state.

---

## Header — a Real Example

`components/header.ts` shows all the patterns in one place:

```ts
function createHeader() {
  let menuOpen = false;                      // plain local state
  const scrolled = createVar(false);         // reactive var — setter auto-schedules render

  window.addEventListener("scroll", () => {
    scrolled.value = window.scrollY > 20;    // write to reactive var
  }, { passive: true });

  return (_state: State, _emit: Emit, _props: {}) =>
    html.fragment(
      nav({
        class: `sticky top-0 ...${scrolled.value ? " shadow-md" : ""}`,
      }, [...]),
      menuOpen ? div({ class: "mobile-menu" }, [...]) : null,
    );
}

export function Header() {
  return html.component("header", createHeader, {});
}
```

Key observations:

- **Named key `"header"`**: ensures the scroll listener is never attached more than once, even if `Header()` is called in different parts of the tree
- **`scrolled` as `createVar`**: writing `scrolled.value = true` automatically calls `scheduleRender()` — no manual call needed
- **`menuOpen` as plain `let`**: mutation requires a manual `scheduleRender()` call from the click handler
- The scroll listener is added in the factory (once) and never removed — a known limitation (no `onUnmount` hook)
