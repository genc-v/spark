# HTML Proxy

`src/html.ts` exports a single object, `html`, that gives you shorthand builders for every HTML tag. Instead of writing `h("div", props, children)` you write `html.div(props, children)` — or destructure: `const { div, span, button } = html`.

## Why a Proxy?

HTML has over 100 tag names. Writing out a function for each (`div`, `span`, `h1`, `input`, `button`, ...) would be hundreds of lines of repetitive code. A JavaScript `Proxy` intercepts property accesses and returns a tag-specific builder on the fly — any tag name just works automatically.

```ts
export const html: Html = new Proxy({} as Html, {
  get(_, tag: string) {
    // tag is whatever property name was accessed: "div", "span", "button", etc.
    // Return a function that calls h(tag, ...)
    return (...args) => { /* ... */ };
  },
});

// This works for ANY tag:
html.div(...)         // calls h("div", ...)
html.customElement()  // calls h("customElement", ...)
html.article(...)     // calls h("article", ...)
```

The Proxy has zero overhead for tags you don't use — the handler only runs when you actually access a property.

## TagFn — Flexible Call Signatures

Each tag function supports four call signatures. The Proxy handler inspects `args.length` and `Array.isArray(args[0])` to figure out which one was used:

```ts
type TagFn = {
  (): VNode // empty element
  (children: Children): VNode // children only
  (props: ElementProps): VNode // props only
  (props: ElementProps, children): VNode // props + children
}
```

```ts
const { div, input, ul, li } = html

div() // <div></div>
div(['hello']) // <div>hello</div>
div({ class: 'box' }) // <div class="box"></div>
div({ class: 'box' }, ['hello']) // <div class="box">hello</div>
```

### How the disambiguation works

```ts
return (...args) => {
  if (args.length === 0) return h(tag)

  if (args.length === 1) {
    if (Array.isArray(args[0])) return h(tag, {}, args[0]) // children-only: single array arg
    return h(tag, args[0]) // props-only: single object arg
  }

  return h(tag, args[0], args[1]) // props + children: two args
}
```

The key insight: children are always passed as an `Array`. Props are always passed as an `Object`. So `Array.isArray(args[0])` unambiguously distinguishes the two one-arg cases.

---

## Special Properties

Three property accesses on `html` are intercepted before the tag fallthrough and return specialized functions instead.

### html.fragment(...children)

Creates a `FragmentNode` — multiple nodes with no wrapper element.

```ts
if (tag === 'fragment') {
  return (...children: Children) => hFragment(children)
}
```

```ts
const { fragment } = html

fragment(div({ class: 'a' }, ['first']), div({ class: 'b' }, ['second']))
// FragmentNode with two ElementNode children — no wrapper div
```

### html.text(value)

Creates a `TextNode` explicitly. Useful when you need a text node but are in a context that expects a VNode (e.g., when mixing styled elements with plain text in a child array).

```ts
if (tag === 'text') {
  return (value: string) => hString(value)
}
```

```ts
html.text('Hello, world!')
// TextNode { type: "text", value: "Hello, world!" }
```

In practice you almost never call this — passing a raw string as a child to `h()` or `hFragment()` is equivalent and more natural.

### html.component(factory | key, factory?, props?)

Creates a `ComponentNode`. Same two-signature API as `hComponent`:

```ts
if (tag === 'component') {
  return (keyOrFactory, factoryOrProps?, props?) => hComponent(keyOrFactory, factoryOrProps, props)
}
```

```ts
// Auto-keyed:
html.component(createCounter, { initialValue: 0 })

// Explicit key (stable across re-renders):
html.component('main-counter', createCounter, { initialValue: 0 })
```

---

## The Html Type

TypeScript doesn't know which tag names the Proxy will handle at runtime, so the type is defined as an index signature plus explicit overrides for the three special properties:

```ts
type Html = Record<string, TagFn> & {
  fragment: (...children: Children) => FragmentNode
  text: (value: string) => VNode
  component: {
    (factory: Function, props?: any): ComponentNode
    (key: string, factory: Function, props?: any): ComponentNode
  }
}
```

The `Record<string, TagFn>` means any property access returns a `TagFn` — TypeScript won't complain about `html.anyTagYouWant`.

---

## Usage Patterns

### Destructuring (most common)

```ts
const { div, span, h1, h2, p, button, input, ul, li, a, nav, section } = html

// Now use like regular functions:
div({ class: 'container' }, [h1({ class: 'title' }, ['Hello']), p({}, ['World'])])
```

### Inline (for one-off use)

```ts
html.div({ class: 'box' }, [html.span({}, ['content'])])
```

### vs h() directly

`html.div(...)` is exactly equivalent to `h("div", ...)` — the proxy just adds a nicer calling syntax. If you need to create a tag dynamically at runtime (the tag name is a variable), you must use `h()` directly since you can't access a proxy property dynamically with `html[tag](...)` in a type-safe way.

```ts
// When tag name is a variable — use h() directly:
function headingAt(level: number, text: string) {
  return h(`h${level}`, {}, [text]) // h1, h2, h3, etc.
}
```
