import type { VNode } from './h'

// Shallow equality check for props
function shallowEqual(objA: any, objB: any): boolean {
  if (Object.is(objA, objB)) return true

  if (typeof objA !== 'object' || objA === null || typeof objB !== 'object' || objB === null) {
    return false
  }

  const keysA = Object.keys(objA)
  const keysB = Object.keys(objB)

  if (keysA.length !== keysB.length) return false

  for (let i = 0; i < keysA.length; i++) {
    if (
      !Object.prototype.hasOwnProperty.call(objB, keysA[i]) ||
      !Object.is(objA[keysA[i]], objB[keysA[i]])
    ) {
      return false
    }
  }

  return true
}

/**
 * A higher-order function that memorizes the result of a component.
 * If the props haven't changed (shallow equality), it returns the exact same
 * Virtual DOM node as the last render.
 *
 * This enables the `patchDOM` algorithm to instantly skip diffing this
 * component and its entire subtree, providing massive performance gains.
 */
export function memo<Props extends Record<string, any>>(component: (props: Props) => VNode) {
  let prevProps: Props | null = null
  let prevVNode: VNode | null = null

  return function (nextProps: Props): VNode {
    if (prevProps && prevVNode && shallowEqual(prevProps, nextProps)) {
      // Props haven't changed! Return the exact same VNode reference.
      return prevVNode
    }

    // Props changed. Re-run the view function.
    const newVNode = component(nextProps)
    prevProps = nextProps
    prevVNode = newVNode
    return newVNode
  }
}
