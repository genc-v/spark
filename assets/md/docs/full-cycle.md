# Full Render Cycle

A complete traced example of every function call — from the user clicking a button to the browser painting the updated frame.

## Setup

We have a simple counter app:

```ts
// state
const initialState = { count: 0 }
const reducers = {
  increment: (s: State) => ({ ...s, count: s.count + 1 }),
}

// view
function view(state: State, emit: Emit) {
  return html.div({ class: 'app' }, [
    html.p({}, [String(state.count)]),
    html.button({ on: { click: () => emit('increment') } }, ['+']),
  ])
}

// boot
const router = createRouter({ state: initialState, reducers, routes, notFound: NotFound })
connectVars(router.scheduleRender)
router.mount(document.getElementById('app')!)
```

---

## Phase 1: Initial Mount

```
router.mount(#app)
  └─ app.mount(#app)                              [app.ts]
       ├─ resetComponentIds()                     [h.ts] counter = 0
       ├─ vdom = view(state, emit)
       │     h("div", { class: "app" }, [...])
       │       h("p", {}, [String(0)])
       │       h("button", { on: { click: fn } }, ["+"])
       │     → ElementNode { tag:"div", children:[p, button] }
       │
       └─ mountDOM(vdom, #app, null, state, emit) [mount-dom.ts]
            createElementNode(div, #app)
              document.createElement("div")
              setAttributes(el, { class: "app" })
              el.className = "app"
              vdom.el = <div.app>
              └─ mountDOM(p, <div>, null)
                   createElementNode(p, <div>)
                     createElement("p")
                     vdom.el = <p>
                     └─ mountDOM(TextNode "0", <p>)
                          createTextNode
                            document.createTextNode("0")
                            vdom.el = Text("0")
                            parentEl.append(Text("0"))
                     parentEl.append(<p>)
              └─ mountDOM(button, <div>, null)
                   createElementNode(button, <div>)
                     createElement("button")
                     addEventListener("click", clickHandler)
                     vdom.listeners = { click: clickHandler }
                     vdom.el = <button>
                     └─ mountDOM(TextNode "+", <button>)
                          createTextNode → Text("+")
                     parentEl.append(<button>)
            #app.append(<div.app>)

Real DOM after mount:
  #app
    <div class="app">
      <p>0</p>
      <button>+</button>
```

---

## Phase 2: User Clicks the Button

```
User clicks <button>
  → "click" event fires on <button>
  → clickHandler() runs: emit("increment")

emit("increment")                                [app.ts]
  └─ dispatcher.dispatch("increment", undefined) [dispatcher.ts]
       └─ #subs.get("increment")!.forEach(handler)
            └─ handler(undefined):
                 state = increment(state, undefined)
                 state = { count: 0 + 1 } = { count: 1 }
       └─ #afterHandlers.forEach(handler)
            └─ scheduleRender()                  [app.ts]
                 isRenderPending? false → proceed
                 isRenderPending = true
                 requestAnimationFrame(renderApp)
```

At this point the function returns. The browser continues processing events. On the next animation frame:

---

## Phase 3: renderApp

```
renderApp()                                      [app.ts]
  ├─ resetComponentIds()                         [h.ts] counter = 0
  ├─ newVdom = view({ count: 1 }, emit)
  │     h("div", { class: "app" }, [...])
  │       h("p", {}, ["1"])      ← "1" not "0"
  │       h("button", { on: { click: newFn } }, ["+"])
  │     → new ElementNode (different object from old vdom)
  │
  └─ vdom = patchDOM(vdom, newVdom, #app, state, emit)  [patch-dom.ts]
```

---

## Phase 4: patchDOM — the Diff

```
patchDOM(oldDiv, newDiv, #app)
  │
  ├─ oldDiv === newDiv? NO (different objects)
  ├─ areNodesEqual(oldDiv, newDiv)?
  │     same type (ELEMENT), same tag ("div") → YES
  │
  ├─ newDiv.el = oldDiv.el  (<div.app> — reuse the real element)
  │
  ├─ patchElement(oldDiv, newDiv)
  │     class: "app" → "app"  → no change
  │     style: {} → {}        → no change
  │     events: none
  │     attrs: none
  │     returns false (no changes)
  │
  └─ patchChildren(oldDiv, newDiv)
         oldChildren = extractChildren(oldDiv) = [oldP, oldButton]
         newChildren = extractChildren(newDiv) = [newP, newButton]
         │
         arraysDiffSequence([oldP, oldButton], [newP, newButton], areNodesEqual)
           index=0: isRemoval? oldP in new → NO
                    isNoop?    areNodesEqual(oldP, newP)? same type, same tag → YES → NOOP
           index=1: isRemoval? oldButton in new → NO
                    isNoop?    areNodesEqual(oldButton, newButton)? YES → NOOP
           → [NOOP(p, orig=0), NOOP(button, orig=1)]
         │
         for NOOP p    → patchDOM(oldP, newP, <div>)
         for NOOP button → patchDOM(oldButton, newButton, <div>)
```

---

## Phase 5: patchDOM recursion — patching `<p>`

```
patchDOM(oldP, newP, <div>)
  ├─ areNodesEqual → YES (both ELEMENT "p")
  ├─ newP.el = oldP.el  (<p> element reused)
  ├─ patchElement(oldP, newP) → no prop changes
  └─ patchChildren(oldP, newP)
         oldChildren = [TextNode "0"]
         newChildren = [TextNode "1"]
         arraysDiffSequence → [NOOP(text, orig=0)]

         NOOP → patchDOM(oldText, newText, <p>)
                  areNodesEqual → YES (both TEXT)
                  newText.el = oldText.el  (same Text node)
                  oldText.value ("0") !== newText.value ("1")
                  → oldText.el.nodeValue = "1"   ← THE ONLY REAL DOM WRITE
```

---

## Phase 6: patchDOM — patching `<button>`

```
patchDOM(oldButton, newButton, <div>)
  ├─ areNodesEqual → YES (both ELEMENT "button")
  ├─ newButton.el = oldButton.el  (<button> reused)
  ├─ patchElement(oldButton, newButton)
  │     events: { click: oldFn } → { click: newFn }
  │     objectsDiff → updated: ["click"]
  │     removeEventListener("click", oldFn)     ← remove old handler
  │     addEventListener("click", newFn)         ← add new handler
  │     newButton.listeners = { click: newFn }
  └─ patchChildren → TextNode "+" unchanged → nodeValue same → no write
```

---

## Phase 7: Browser Paints

```
renderApp() returns
isRenderPending = false

Browser paints frame:
  <p> now displays "1"

Total real DOM writes this cycle:
  1. textNode.nodeValue = "1"
  2. removeEventListener("click", oldFn)
  3. addEventListener("click", newFn)
```

The `<div>`, `<p>`, and `<button>` elements themselves were never removed or recreated.

---

## Navigation Flow

A separate flow: clicking a link.

```
User clicks <a href="/docs/routing">
  → "click" event bubbles to document
  → onLinkClick(e) fires                        [router.ts]
       a = e.target.closest("a")               → <a href="/docs/routing">
       href = "/docs/routing"
       starts with "/"? YES
       metaKey/ctrlKey/shiftKey? NO
       e.preventDefault()
       appEmit("navigate", "/docs/routing")

dispatcher.dispatch("navigate", "/docs/routing")
  └─ navigate reducer runs:
       window.location.pathname !== "/docs/routing" → pushState
       window.history.pushState(null, "", "/docs/routing")
       window.scrollTo(0, 0)
       matchRoute("/docs/routing", routes)
         → { def: routingPageDef, params: {} }
       return { ...state, route: { path:"/docs/routing", ... }, _pageView: RoutingPage }
  └─ afterEveryCommand → scheduleRender()
       requestAnimationFrame(renderApp)

renderApp()
  resetComponentIds()
  newVdom = routerView(state, emit)
    state._pageView = RoutingPage
    → RoutingPage(state, emit, {})  ← new page view called
    → returns entire new page VNode tree
  vdom = patchDOM(oldVdom, newVdom, #app)
    ← diffs old page tree against new page tree
    ← likely incompatible at the top level → destroyDOM(old) + mountDOM(new)
    ← or partially compatible if layout components are reused

Browser paints: URL bar shows /docs/routing, page content updated
```

---

## Summary

Every re-render follows the same path:

```
emit(command, payload)
  → dispatcher.dispatch
    → reducer: state mutated
    → afterEveryCommand: scheduleRender()
      → isRenderPending guard (batch multiple emits)
      → requestAnimationFrame(renderApp)
        → resetComponentIds()
        → view(state, emit) → new VNode tree
        → patchDOM(oldVdom, newVdom)
          → areNodesEqual? compatible → patch in place
          → patchElement (attrs / class / style / events)
          → patchChildren
            → arraysDiffSequence → [ADD/REMOVE/MOVE/NOOP ops]
            → execute ops against real DOM
          → recurse for each child
        → vdom = newVdom (updated reference stored)
      → isRenderPending = false
→ Browser paints updated frame
```

The only real DOM writes are the ones `patchDOM` determines are necessary. Everything else is pure JavaScript object comparison.
