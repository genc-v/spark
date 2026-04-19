// app.ts -- The application instance
//
// createApp() wires together your state, reducers, and view function.
// It returns an object with mount() and unmount().
//
// How it works:
//   1. You define state (your data), reducers (how commands change the data),
//      and a view function (state -> virtual DOM).
//   2. On mount(), it renders the initial virtual DOM into real DOM.
//   3. When a component calls emit("some-command", payload):
//      a. The dispatcher finds the reducer for "some-command"
//      b. The reducer creates new state
//      c. The dispatcher fires its "after every command" hook
//      d. That hook calls renderApp(), which diffs old vs new virtual DOM
//         and patches only what changed in the real DOM.

import { destroyDOM } from './destroy-dom'
import { Dispatcher } from './dispatcher'
import { mountDOM } from './mount-dom'
import { patchDOM } from './patch-dom'
import { resetComponentIds } from './h'
import type { VNode } from './h'

// ── Types ──
//
// Typesafe emits, derived from the reducers object:
//   - emit() only accepts names that exist in `reducers`
//   - the payload type is inferred from each reducer's second parameter
//   - if a reducer takes no payload, emit() refuses one
//   - if a reducer takes a payload, emit() requires it with the right type
//
// Usage from a component:
//   export const reducers = {
//     inc: (s: S) => ({ ...s, n: s.n + 1 }),
//     add: (s: S, n: number) => ({ ...s, n: s.n + n }),
//   };
//   export function View(s: S, emit: Emit<typeof reducers>) { ... }

export type Reducer<S, P = void> = (state: S, payload: P) => S

// Extract the payload type for each reducer in R.
// - Two-arg reducer → that second arg's type
// - One-arg reducer → void (no payload)
export type PayloadOf<R> = {
  [K in keyof R]: R[K] extends (...a: any[]) => any
    ? Parameters<R[K]> extends [any, infer P]
      ? P
      : void
    : never
}

// Default (R = any) gives the old loose signature so untyped/external
// callers (e.g. the router) still work. Pass a concrete reducers type
// (e.g. `Emit<typeof reducers>`) to get strict per-event typing.
export type Emit<R = any> = [unknown] extends [R]
  ? (eventName: string, payload?: unknown) => void
  : <K extends keyof R & string>(
      eventName: K,
      ...args: PayloadOf<R>[K] extends void ? [] : [payload: PayloadOf<R>[K]]
    ) => void

export type ViewFn<S, R = any> = (state: S, emit: Emit<R>) => VNode

export interface AppConfig<S, R = any> {
  state: S
  view: ViewFn<S, R>
  reducers?: R
}

// ── createApp ──

export function createApp<S, R extends Record<string, (state: S, ...args: any[]) => S>>(
  config: AppConfig<S, R>
) {
  let { state } = config
  const { view, reducers = {} as R } = config

  let parentEl: HTMLElement | null = null
  let vdom: VNode | null = null

  const dispatcher = new Dispatcher()

  // After every command, re-render the app
  let isRenderPending = false
  function scheduleRender() {
    if (isRenderPending) return
    isRenderPending = true
    requestAnimationFrame(() => {
      renderApp()
      isRenderPending = false
    })
  }

  const subscriptions: (() => void)[] = [dispatcher.afterEveryCommand(scheduleRender)]

  // This is what components call: emit("add-todo", payload)
  function emit(eventName: string, payload?: unknown) {
    dispatcher.dispatch(eventName, payload)
  }

  // Wire up each reducer: when a command is dispatched, run the reducer
  // to compute new state
  for (const actionName in reducers) {
    const reducer = reducers[actionName]
    const unsub = dispatcher.subscribe(actionName, (payload) => {
      state = reducer(state, payload)
    })
    subscriptions.push(unsub)
  }

  // Diff old vdom vs new vdom and patch the real DOM
  function renderApp() {
    resetComponentIds()
    const newVdom = view(state, emit)
    vdom = patchDOM(vdom!, newVdom, parentEl!, state, emit)
  }

  return {
    // First render: create the virtual DOM and mount it into real DOM
    mount(_parentEl: HTMLElement) {
      resetComponentIds()
      parentEl = _parentEl
      vdom = view(state, emit)
      mountDOM(vdom, parentEl, null, state, emit)
    },

    // Tear everything down
    unmount() {
      destroyDOM(vdom!)
      vdom = null
      subscriptions.forEach((unsub) => unsub())
    },

    // Expose emit so external code (like the router) can dispatch commands
    emit,

    // Expose scheduleRender so external reactive vars (createVar) can trigger re-renders
    scheduleRender,
  }
}
