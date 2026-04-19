# HTML Builders — `html.ts`

`html` is a `Proxy` that gives you a shorthand builder function for every HTML tag, plus three special helpers. Instead of calling `h("div", props, children)` directly, you destructure the tag you need and call it like a function.

```ts
import { html } from './src/index'

const { div, span, button, input } = html
```

---

## Tag functions

Every property access on `html` returns a builder for that tag. Each builder supports four call signatures:

```ts
div() // no props, no children
div(['hello']) // children only
div({ class: 'box' }) // props only
div({ class: 'box' }, ['hello']) // props + children
```

The builder figures out which signature you used: if the first argument is an array it treats it as children, otherwise as props.

Under the hood each call produces an `ElementNode` via `h()`, so all the same rules apply — `null`/`undefined` children are filtered, raw strings become `TextNode`s.

```ts
const { ul, li } = html

ul([li(['one']), li(['two']), isAdmin ? li(['admin panel']) : null])
```

---

## Special helpers

### `html.fragment(...children)`

Creates a `FragmentNode` — multiple sibling nodes with no wrapper element.

```ts
html.fragment(h1(['Title']), p(['Body text']))
```

Unlike `h` and tag builders, `fragment` takes children as spread arguments rather than an array.

### `html.text(value)`

Creates a `TextNode` explicitly. Rarely needed since strings in children arrays are auto-converted, but useful when you need a standalone text node.

```ts
html.text('hello')
```

### `html.component(factory, props?)`

### `html.component(key, factory, props?)`

Creates a `ComponentNode`. Two signatures matching `hComponent`:

```ts
// auto key — position in render tree
html.component(createCounter, { initialValue: 0 })

// explicit stable key
html.component('my-counter', createCounter, { initialValue: 0 })
```

See [`h.md`](./h.md) for when to use each.

---

## How the Proxy works

```ts
export const html = new Proxy({} as Html, {
  get(_, tag: string) {
    if (tag === "fragment") { ... }
    if (tag === "text")     { ... }
    if (tag === "component") { ... }

    // any other tag name → element builder
    return (...args) => {
      if (args.length === 0) return h(tag);
      if (args.length === 1) {
        if (Array.isArray(args[0])) return h(tag, {}, args[0]);
        return h(tag, args[0]);
      }
      return h(tag, args[0], args[1]);
    };
  },
});
```

There is no list of valid tags — any string works. `html.customElement`, `html.svg`, `html.myTag` all produce valid element nodes. TypeScript sees them all as `TagFn` via the `Record<string, TagFn>` index signature on the `Html` type.

---

## Flow

`html` is purely a convenience layer. Every call ends up at `h()`, `hFragment()`, or `hComponent()` in `h.ts` — the returned VNode is identical to what you'd get calling those directly.

```
const { div, button } = html

div({ class: "box" }, ["hello"])
  │
  └─ Proxy.get(_, "div")               ← returns a TagFn for "div"
       │
       └─ TagFn({ class: "box" }, ["hello"])
            │
            ├─ args.length === 2        ← props + children branch
            └─ h("div", { class: "box" }, ["hello"])   [h.ts]
                 └─ returns ElementNode

html.fragment(h1(["hi"]), p(["body"]))
  └─ Proxy.get(_, "fragment")
       └─ (...children) => hFragment(children)         [h.ts]
            └─ returns FragmentNode

html.component(createHeader, {})
  └─ Proxy.get(_, "component")
       └─ hComponent(createHeader, {})                 [h.ts]
            └─ returns ComponentNode { key: "__c_0", factory: createHeader }
```

After this point, everything flows into `mountDOM` or `patchDOM`. `html.ts` has no other responsibilities.
