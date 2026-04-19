# TypeScript Types Reference

All exported types across the framework in one place.

---

## Virtual DOM — `src/h.ts`

### `DOM_TYPES`

```ts
const DOM_TYPES = {
  TEXT: 'text',
  ELEMENT: 'element',
  FRAGMENT: 'fragment',
  COMPONENT: 'component',
}
```

### `TextNode`

```ts
interface TextNode {
  type: 'text'
  value: string
  el?: Text
}
```

### `ElementNode`

```ts
interface ElementNode {
  type: 'element'
  tag: string
  props: ElementProps
  children: VNode[]
  el?: HTMLElement
  listeners?: Record<string, EventListener>
}
```

### `ElementProps`

```ts
interface ElementProps {
  key?: string | number // identity hint for the keyed diff path
  class?: string | string[]
  style?: Record<string, string>
  on?: Record<string, EventListener>
  [key: string]: unknown
}
```

### `FragmentNode`

```ts
interface FragmentNode {
  type: 'fragment'
  children: VNode[]
  el?: HTMLElement
}
```

### `ComponentNode`

```ts
interface ComponentNode {
  type: 'component'
  key: string
  factory: Function
  props?: any
  children?: VNode[] // unused by the framework; available for components that slot children
  renderFn?: Function
  renderedVNode?: VNode
  el?: Node
}
```

### `VNode`

```ts
type VNode = TextNode | ElementNode | FragmentNode | ComponentNode
```

---

## App — `src/app.ts`

### `Reducer<S, P>`

```ts
type Reducer<S, P = void> = (state: S, payload: P) => S
```

### `PayloadOf<R>`

Extracts the payload type for each key of a reducers object. One-arg reducers produce `void`; two-arg reducers produce the type of the second argument.

```ts
type PayloadOf<R> = {
  [K in keyof R]: R[K] extends (...a: any[]) => any
    ? Parameters<R[K]> extends [any, infer P]
      ? P
      : void
    : never
}
```

### `Emit<R>`

The emit function type. Defaults to a loose signature (`any`) for internal/router use. Pass a concrete reducers type to get fully typesafe emit.

```ts
type Emit<R = any> = [unknown] extends [R]
  ? (eventName: string, payload?: unknown) => void
  : <K extends keyof R & string>(
      eventName: K,
      ...args: PayloadOf<R>[K] extends void ? [] : [payload: PayloadOf<R>[K]]
    ) => void
```

### `ViewFn<S, R>`

```ts
type ViewFn<S, R = any> = (state: S, emit: Emit<R>) => VNode
```

### `AppConfig<S, R>`

```ts
interface AppConfig<S, R = any> {
  state: S
  view: ViewFn<S, R>
  reducers?: R
}
```

---

## Router — `src/router.ts`

### `RouteParams`

```ts
type RouteParams = Record<string, string>
```

### `PageView<S, R>`

The shape of a page's default export.

```ts
type PageView<S, R = any> = (state: S, emit: Emit<R>, params: RouteParams) => VNode
```

### `RouteDefinition`

```ts
interface RouteDefinition {
  path: string
  pattern: RegExp
  paramNames: string[]
  view: PageView<any>
}
```

---

## Diff — `src/diff.ts`

### `DiffOp<T>`

```ts
type DiffOp<T> = AddOp<T> | RemoveOp<T> | MoveOp<T> | NoopOp<T>

interface AddOp<T> {
  op: 'add'
  index: number
  item: T
}
interface RemoveOp<T> {
  op: 'remove'
  index: number
  item: T
}
interface MoveOp<T> {
  op: 'move'
  originalIndex: number
  from: number
  index: number
  item: T
}
interface NoopOp<T> {
  op: 'noop'
  originalIndex: number
  index: number
  item: T
}
```

---

## Application — `interfaces/index.ts`

### `State`

The global application state shape. Extend this as the app grows.

```ts
interface State {}
```

---

## Flow — where types are used at runtime vs compile time

Most of these types are **compile-time only** — they are erased by TypeScript and produce no JavaScript. A few shape runtime behaviour.

```
Compile-time only (erased):
  VNode, TextNode, ElementNode, FragmentNode, ComponentNode
  ElementProps, EventHandlers
  Reducer<S,P>, PayloadOf<R>, ViewFn<S,R>, AppConfig<S,R>
  RouteParams, PageView<S,R>, RouteDefinition
  DiffOp<T>, AddOp<T>, RemoveOp<T>, MoveOp<T>, NoopOp<T>
  State (interfaces/index.ts)

Runtime value (survives build):
  DOM_TYPES          ← { TEXT, ELEMENT, FRAGMENT, COMPONENT }
                       used in switch statements in mount/patch/destroy
  ARRAY_DIFF_OP      ← { ADD, REMOVE, MOVE, NOOP }
                       used in the patchChildren loop

Emit<R>:
  compile-time: enforces correct command names and payload types
  runtime: the actual emit function is just (name, payload) => dispatcher.dispatch(name, payload)
           the generic R is erased — no runtime overhead
```

`DOM_TYPES` and `ARRAY_DIFF_OP` are the only things in this list that affect what the code actually does at runtime. Everything else is purely for TypeScript to catch mistakes.
