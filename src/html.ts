// html.ts -- Shorthand element builders
//
// Instead of writing:
//   h("div", { class: "box" }, ["hello"])
//
// You can write:
//   div({ class: "box" }, ["hello"])
//
// It's a Proxy -- any HTML tag name just works:
//   const { div, span, h1, button, input, ul, li } = html;
//
// Each tag supports flexible call signatures:
//   div()                          -- empty element
//   div(["hello", "world"])        -- children only
//   div({ class: "box" })          -- props only
//   div({ class: "box" }, ["hi"])  -- props + children

import { h, hFragment, hString, hComponent } from './h'
import type { ElementProps, VNode, FragmentNode, ComponentNode } from './h'

type Child = VNode | string | null | undefined
type Children = Child[]

type TagFn = {
  (): VNode
  (children: Children): VNode
  (props: ElementProps): VNode
  (props: ElementProps, children: Children): VNode
}

type Html = Record<string, TagFn> & {
  fragment: (...children: Children) => FragmentNode
  text: (value: string) => VNode
  component: {
    (factory: Function, props?: any): ComponentNode
    (key: string, factory: Function, props?: any): ComponentNode
  }
}

export const html: Html = new Proxy({} as Html, {
  get(_, tag: string) {
    if (tag === 'fragment') {
      return (...children: Children) => hFragment(children)
    }
    if (tag === 'text') {
      return (value: string) => hString(value)
    }
    if (tag === 'component') {
      return (keyOrFactory: string | Function, factoryOrProps?: Function | any, props?: any) =>
        hComponent(keyOrFactory, factoryOrProps, props)
    }

    // For any other tag: figure out which signature was used
    return (...args: [] | [Children] | [ElementProps] | [ElementProps, Children]) => {
      if (args.length === 0) return h(tag)
      if (args.length === 1) {
        // One arg: is it children (array) or props (object)?
        if (Array.isArray(args[0])) return h(tag, {}, args[0])
        return h(tag, args[0] as ElementProps)
      }
      return h(tag, args[0] as ElementProps, args[1] as Children)
    }
  },
})
