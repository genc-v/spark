# Mounting — `mount-dom.ts`

`mountDOM` is the first render. Given a VNode tree it walks every node, creates the corresponding real DOM node, attaches event listeners, sets attributes, and inserts everything into the page. After mounting, each VNode has an `el` property pointing to its real DOM counterpart — that reference is needed later by `patchDOM` and `destroyDOM`.

```ts
mountDOM(vdom, parentEl, index?, state?, emit?)
```

| Parameter  | Description                                                                |
| ---------- | -------------------------------------------------------------------------- |
| `vdom`     | The VNode tree to mount                                                    |
| `parentEl` | The real DOM element to insert into                                        |
| `index`    | Optional position within `parentEl.childNodes`. `null` or omitted = append |
| `state`    | Current app state, passed down to components                               |
| `emit`     | The emit function, passed down to components                               |

---

## How each node type is mounted

### Text node

Creates a `document.createTextNode`, stores the reference in `vdom.el`, inserts it.

```
hString("hello") → Text("hello") inserted into parentEl
```

### Element node

1. Creates the element via `document.createElement(tag)`
2. Splits `props` into `on` (event handlers) and everything else (attributes)
3. Attaches each event handler via `addEventListener`, stores the references in `vdom.listeners` so they can be removed later
4. Sets attributes, classes, and styles via `setAttributes`
5. Stores the element in `vdom.el`
6. Recursively calls `mountDOM` on each child
7. Inserts the element into `parentEl`

### Fragment node

A fragment has no real DOM element of its own. `vdom.el` is set to `parentEl` (the parent it lives inside). Each child is mounted directly into `parentEl`. If `index` is a number, children are placed at `index`, `index+1`, `index+2`, … so they land in the right position during reconciliation. If `index` is `null` (initial mount), all children are simply appended.

### Component node

1. Calls `vdom.factory()` with no arguments — this runs the setup code once and returns a render function. The render function is stored as `vdom.renderFn`.
2. Calls `renderFn(state, emit, vdom.props)` to get the component's VNode tree.
3. Mounts that VNode tree into `parentEl`.
4. Stores the resulting `el` reference up into `vdom.el`.

The factory is only ever called here, on first mount. On every subsequent render `patchDOM` reuses the same `renderFn` (preserving its closure and any local state).

---

## `setAttributes`

Handles the three kinds of props an element can have:

- **`class`** — set via `el.className` (string) or `el.classList.add(...classes)` (array)
- **`style`** — set directly on `el.style` as key/value pairs
- **`data-*` attributes** — set via `el.setAttribute`
- **everything else** — assigned directly as a property on the element (`el.value`, `el.href`, `el.disabled`, etc.)

Setting `null` or `undefined` removes the attribute.

---

## Re-render visualizer

`createElementNode` checks for a `show-rerenders` class on `document.body`. When present, every newly mounted element gets a `rerender-flash` CSS class added immediately. This is a dev-only debug feature — add `show-rerenders` to `<body>` to visually highlight which parts of the DOM are being created vs patched on each render.

---

## Insert helper

```ts
insert(el, parentEl, index?)
```

- If `index` is `null` or `undefined`: appends to the end
- If `index` is within bounds: uses `insertBefore(el, childNodes[index])`
- If `index` is past the end: appends

This is used by both element and fragment mounting to control exactly where in `parentEl` a node lands — necessary during reconciliation when `patchDOM` adds or moves children.

---

## Flow

`mountDOM` is called once by `createApp.mount()` for the initial render, and again by `patchDOM` whenever a node needs to be inserted or replaced.

```
createApp.mount(parentEl)                             [app.ts]
  │
  ├─ resetComponentIds()                              [h.ts]
  ├─ vdom = view(state, emit)                         → VNode tree
  └─ mountDOM(vdom, parentEl, null, state, emit)
       │
       └─ switch vdom.type
            │
            ├─ TEXT
            │    └─ createTextNode(vdom, parentEl, index)
            │         ├─ document.createTextNode(value)
            │         ├─ vdom.el = textNode
            │         └─ insert(textNode, parentEl, index)
            │
            ├─ ELEMENT
            │    └─ createElementNode(vdom, parentEl, index, state, emit)
            │         ├─ document.createElement(tag)
            │         ├─ split props → { on: events, ...attrs }
            │         ├─ for each event: element.addEventListener(name, handler)
            │         │    └─ vdom.listeners[name] = handler  ← saved for later removal
            │         ├─ setAttributes(element, attrs)
            │         │    ├─ el.className = ...     (class)
            │         │    ├─ el.style[prop] = ...   (style)
            │         │    └─ el[name] = value        (everything else)
            │         ├─ vdom.el = element
            │         ├─ for each child: mountDOM(child, element, null, state, emit)  ← recurse
            │         └─ insert(element, parentEl, index)
            │
            ├─ FRAGMENT
            │    └─ createFragmentNodes(vdom, parentEl, index, state, emit)
            │         ├─ vdom.el = parentEl           ← no element of its own
            │         └─ for each child i:
            │              index != null → mountDOM(child, parentEl, index + i, ...)  ← positional
            │              index == null → mountDOM(child, parentEl, null, ...)       ← append
            │
            └─ COMPONENT
                 └─ createComponentNode(vdom, parentEl, index, state, emit)
                      ├─ renderFn = vdom.factory()    ← setup code runs ONCE
                      ├─ vdom.renderFn = renderFn     ← cached for future patches
                      ├─ childVdom = renderFn(state, emit, vdom.props)
                      ├─ mountDOM(childVdom, parentEl, index, ...)  ← recurse
                      └─ vdom.el = childVdom.el        ← bubble reference up
```

After `mountDOM` returns, every VNode in the tree has a populated `el` field pointing to its real DOM node. `patchDOM` and `destroyDOM` rely on these references.
