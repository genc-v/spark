// patch-dom.ts -- The reconciliation algorithm
//
// Instead of destroying the whole DOM and rebuilding it every time
// the state changes, we compare the old and new virtual DOM trees
// and apply only the differences. This is MUCH faster.
//
// The flow:
//   1. Compare old and new root nodes
//   2. If they're different types (or different tags), replace entirely
//   3. If they're the same, patch their properties in place
//   4. Then diff their children lists and recurse

import { destroyDOM } from './destroy-dom'
import { arraysDiff, arraysDiffSequence, ARRAY_DIFF_OP } from './diff'
import type { DiffOp } from './diff'
import { mountDOM } from './mount-dom'
import { DOM_TYPES, extractChildren } from './h'
import type { VNode, ElementNode } from './h'

// ── Are two virtual nodes "the same"? ──
// If yes, we can reuse the DOM node and just patch its properties.
// If no, we destroy the old and mount the new.

function vnodeKey(vnode: VNode): string {
  switch (vnode.type) {
    case DOM_TYPES.TEXT:
      return '\x00t'
    case DOM_TYPES.FRAGMENT:
      return '\x00f'
    case DOM_TYPES.COMPONENT:
      return `\x00c:${vnode.key}`
    case DOM_TYPES.ELEMENT: {
      const k = vnode.props.key
      return k != null ? `${vnode.tag}:${k}` : `\x00e:${vnode.tag}`
    }
  }
}

function areNodesEqual(nodeOne: VNode, nodeTwo: VNode): boolean {
  if (nodeOne.type !== nodeTwo.type) return false
  if (nodeOne.type === DOM_TYPES.ELEMENT && nodeTwo.type === DOM_TYPES.ELEMENT) {
    const k1 = nodeOne.props.key,
      k2 = nodeTwo.props.key
    if (k1 != null || k2 != null) return k1 === k2
    return nodeOne.tag === nodeTwo.tag
  }
  if (nodeOne.type === DOM_TYPES.COMPONENT && nodeTwo.type === DOM_TYPES.COMPONENT) {
    return nodeOne.key === nodeTwo.key
  }
  return true
}

function objectsDiff(oldObj: Record<string, unknown>, newObj: Record<string, unknown>) {
  const oldKeys = Object.keys(oldObj)
  const newKeys = Object.keys(newObj)
  return {
    added: newKeys.filter((key) => !(key in oldObj)),
    removed: oldKeys.filter((key) => !(key in newObj)),
    updated: newKeys.filter((key) => key in oldObj && oldObj[key] !== newObj[key]),
  }
}

export function patchDOM(
  oldVdom: VNode,
  newVdom: VNode,
  parentEl: HTMLElement,
  state?: any,
  emit?: any
): VNode {
  // FAST PATH: If it's the exact same object reference, nothing changed!
  // We completely skip diffing this node and its entire subtree.
  if (oldVdom === newVdom) {
    return newVdom
  }

  if (!areNodesEqual(oldVdom, newVdom)) {
    const index = findIndexInParent(parentEl, oldVdom.el as Node)
    destroyDOM(oldVdom)
    mountDOM(newVdom, parentEl, index, state, emit)
    return newVdom
  }

  ;(newVdom as { el?: Node }).el = oldVdom.el

  switch (newVdom.type) {
    case DOM_TYPES.TEXT: {
      if (oldVdom.type === DOM_TYPES.TEXT && oldVdom.value !== newVdom.value) {
        ;(oldVdom.el as Text).nodeValue = newVdom.value
        if (document.body.classList.contains('show-rerenders')) {
          const parent = (oldVdom.el as Text).parentElement
          if (parent) {
            parent.classList.remove('rerender-flash')
            void parent.offsetWidth
            parent.classList.add('rerender-flash')
          }
        }
      }
      return newVdom
    }

    case DOM_TYPES.ELEMENT: {
      if (oldVdom.type === DOM_TYPES.ELEMENT) {
        const didUpdate = patchElement(oldVdom, newVdom)
        // Re-render visualizer
        if (didUpdate && document.body.classList.contains('show-rerenders')) {
          const el = newVdom.el as HTMLElement
          el.classList.remove('rerender-flash')
          // force reflow
          void el.offsetWidth
          el.classList.add('rerender-flash')
        }
      }
      break
    }

    case DOM_TYPES.COMPONENT: {
      if (oldVdom.type === DOM_TYPES.COMPONENT) {
        newVdom.renderFn = oldVdom.renderFn
        const newChildVdom = newVdom.renderFn!(state, emit, newVdom.props)
        newVdom.renderedVNode = patchDOM(
          oldVdom.renderedVNode!,
          newChildVdom,
          parentEl,
          state,
          emit
        )
        newVdom.el = newVdom.renderedVNode.el
      }
      return newVdom
    }
  }

  // Both elements and fragments can have children -- diff them
  const childrenUpdated = patchChildren(oldVdom, newVdom, state, emit)
  if (
    childrenUpdated &&
    document.body.classList.contains('show-rerenders') &&
    newVdom.type === DOM_TYPES.ELEMENT
  ) {
    const el = newVdom.el as HTMLElement
    el.classList.remove('rerender-flash')
    void el.offsetWidth
    el.classList.add('rerender-flash')
  }

  return newVdom
}

function findIndexInParent(parentEl: HTMLElement, el?: Node): number | null {
  if (!el) return null
  const index = Array.from(parentEl.childNodes).indexOf(el as ChildNode)
  return index < 0 ? null : index
}

function patchElement(oldVdom: ElementNode, newVdom: ElementNode): boolean {
  const el = oldVdom.el!
  const { class: oldClass, style: oldStyle, on: oldEvents, ...oldAttrs } = oldVdom.props
  const { class: newClass, style: newStyle, on: newEvents, ...newAttrs } = newVdom.props

  let didUpdate = false
  if (patchAttrs(el, oldAttrs as Record<string, unknown>, newAttrs as Record<string, unknown>))
    didUpdate = true
  if (patchClasses(el, oldClass, newClass)) didUpdate = true
  if (
    patchStyles(
      el,
      (oldStyle ?? {}) as Record<string, string>,
      (newStyle ?? {}) as Record<string, string>
    )
  )
    didUpdate = true

  const { newListeners } = patchEvents(
    el,
    oldVdom.listeners ?? {},
    (oldEvents ?? {}) as Record<string, EventListener>,
    (newEvents ?? {}) as Record<string, EventListener>
  )
  newVdom.listeners = newListeners

  return didUpdate
}

function patchAttrs(
  el: HTMLElement,
  oldAttrs: Record<string, unknown>,
  newAttrs: Record<string, unknown>
): boolean {
  const { added, removed, updated } = objectsDiff(oldAttrs, newAttrs)
  for (const attr of removed) {
    ;(el as unknown as Record<string, unknown>)[attr] = null
    el.removeAttribute(attr)
  }
  for (const attr of added.concat(updated)) {
    const value = newAttrs[attr]
    if (value == null) {
      el.removeAttribute(attr)
    } else if (attr.startsWith('data-')) {
      el.setAttribute(attr, String(value))
    } else {
      ;(el as unknown as Record<string, unknown>)[attr] = value
    }
  }
  return added.length > 0 || removed.length > 0 || updated.length > 0
}

function patchClasses(
  el: HTMLElement,
  oldClass?: string | string[],
  newClass?: string | string[]
): boolean {
  const oldClasses = toClassList(oldClass)
  const newClasses = toClassList(newClass)
  const { added, removed } = arraysDiff(oldClasses, newClasses)
  if (removed.length > 0) el.classList.remove(...removed)
  if (added.length > 0) el.classList.add(...added)
  return added.length > 0 || removed.length > 0
}

function toClassList(classes?: string | string[]): string[] {
  if (!classes) return []
  return (Array.isArray(classes) ? classes : classes.split(/(\s+)/)).filter((s) => s.trim() !== '')
}

function patchStyles(
  el: HTMLElement,
  oldStyle: Record<string, string>,
  newStyle: Record<string, string>
): boolean {
  const { added, removed, updated } = objectsDiff(oldStyle, newStyle)
  for (const s of removed) {
    ;(el.style as unknown as Record<string, string | null>)[s] = null
  }
  for (const s of added.concat(updated)) {
    ;(el.style as unknown as Record<string, string>)[s] = newStyle[s]
  }
  return added.length > 0 || removed.length > 0 || updated.length > 0
}

function patchEvents(
  el: HTMLElement,
  oldListeners: Record<string, EventListener>,
  oldEvents: Record<string, EventListener>,
  newEvents: Record<string, EventListener>
) {
  const { removed, added, updated } = objectsDiff(oldEvents, newEvents)

  for (const name of removed.concat(updated)) {
    el.removeEventListener(name, oldListeners[name])
  }

  // Preserve listeners that are still attached to the DOM.
  // Previously only added/updated were returned, which meant unchanged
  // listeners were "lost" — on the next patch, removeEventListener couldn't
  // find the original reference, leaving zombie listeners and stacked DOM.
  const result: Record<string, EventListener> = {}
  for (const name in oldListeners) {
    if (!removed.includes(name) && !updated.includes(name)) {
      result[name] = oldListeners[name]
    }
  }
  for (const name of added.concat(updated)) {
    el.addEventListener(name, newEvents[name] as EventListener)
    result[name] = newEvents[name] as EventListener
  }
  return {
    newListeners: result,
    eventsChanged: added.length > 0 || removed.length > 0 || updated.length > 0,
  }
}

function patchChildren(oldVdom: VNode, newVdom: VNode, state?: any, emit?: any): boolean {
  const oldChildren = extractChildren(oldVdom)
  const newChildren = extractChildren(newVdom)
  const parentEl = oldVdom.el as HTMLElement

  // vnodeKey is passed as the keyFn so arraysDiffSequence runs in O(n) instead
  // of O(n²): isRemoval uses a pre-built Set and findIndexFrom uses key
  // comparison, both O(1) for unique keys.
  const diffSeq: DiffOp<VNode>[] = arraysDiffSequence(
    oldChildren,
    newChildren,
    areNodesEqual,
    vnodeKey
  )

  let childrenUpdated = false

  for (const operation of diffSeq) {
    switch (operation.op) {
      case ARRAY_DIFF_OP.ADD: {
        mountDOM(operation.item, parentEl, operation.index, state, emit)
        childrenUpdated = true
        break
      }
      case ARRAY_DIFF_OP.REMOVE: {
        destroyDOM(operation.item)
        childrenUpdated = true
        break
      }
      case ARRAY_DIFF_OP.MOVE: {
        const oldChild = oldChildren[operation.originalIndex]
        const newChild = newChildren[operation.index]
        const el = oldChild.el as ChildNode
        const elAtTarget = parentEl.childNodes[operation.index]
        parentEl.insertBefore(el, elAtTarget)
        patchDOM(oldChild, newChild, parentEl, state, emit)
        childrenUpdated = true
        break
      }
      case ARRAY_DIFF_OP.NOOP: {
        patchDOM(
          oldChildren[operation.originalIndex],
          newChildren[operation.index],
          parentEl,
          state,
          emit
        )
        break
      }
    }
  }

  return childrenUpdated
}
