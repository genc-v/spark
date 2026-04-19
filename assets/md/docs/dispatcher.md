# Dispatcher

`src/dispatcher.ts` is the event bus. It decouples the components that call `emit()` from the reducers that handle those calls. Components don't know anything about reducers; reducers don't know anything about components. The Dispatcher is the only connection between them.

## How it fits in

```
component calls emit("add-todo", text)
  → dispatcher.dispatch("add-todo", text)
    → reducer runs: state = addTodo(state, text)
    → afterEveryCommand hook fires: scheduleRender()
      → requestAnimationFrame → view() → patchDOM
```

---

## Class Structure

```ts
export class Dispatcher {
  #subs = new Map<string, Handler[]>() // command name → list of handlers
  #afterHandlers: (() => void)[] = [] // run after EVERY command dispatched
}
```

`#subs` is a `Map` from command name to an array of handlers. Multiple handlers can be subscribed to the same command (though in practice each command has exactly one reducer). `#afterHandlers` is a list of hooks that fire after any command is dispatched — `createApp` uses this to trigger re-renders.

---

## subscribe(commandName, handler)

Registers a handler for a command. Returns an unsubscribe function.

```ts
subscribe(commandName: string, handler: Handler): () => void {
  if (!this.#subs.has(commandName)) {
    this.#subs.set(commandName, []);
  }
  const handlers = this.#subs.get(commandName)!;

  // Deduplication guard: silently no-op if same handler registered twice
  if (handlers.includes(handler)) return () => {};

  handlers.push(handler);

  // Return an unsubscribe function
  return () => {
    const idx = handlers.indexOf(handler);
    handlers.splice(idx, 1);
  };
}
```

The returned unsubscribe function is stored by `createApp` in a `subscriptions` array. When `unmount()` is called, every unsubscribe function runs, preventing memory leaks from orphaned subscriptions.

```ts
// In createApp:
const subscriptions: (() => void)[] = [
  dispatcher.afterEveryCommand(scheduleRender), // unsub for the after-hook
]

for (const actionName in reducers) {
  const unsub = dispatcher.subscribe(actionName, (payload) => {
    state = reducers[actionName](state, payload)
  })
  subscriptions.push(unsub)
}

// On unmount:
subscriptions.forEach((unsub) => unsub())
```

---

## afterEveryCommand(handler)

Registers a function that runs **after any command** is dispatched — regardless of which command. `createApp` uses this single hook to schedule re-renders: whenever any command fires and any reducer runs, the UI gets updated.

```ts
afterEveryCommand(handler: () => void): () => void {
  this.#afterHandlers.push(handler);
  return () => {
    const idx = this.#afterHandlers.indexOf(handler);
    this.#afterHandlers.splice(idx, 1);
  };
}
```

This design means the render cycle doesn't need to know which command fired or what state changed — it just re-renders after every state mutation.

---

## dispatch(commandName, payload?)

Runs all handlers for `commandName`, then runs all `afterEveryCommand` hooks.

```ts
dispatch(commandName: string, payload?: unknown) {
  if (this.#subs.has(commandName)) {
    this.#subs.get(commandName)!.forEach((handler) => handler(payload));
  } else {
    console.warn(`No handlers for command: ${commandName}`);
  }
  this.#afterHandlers.forEach((handler) => handler());
}
```

> [!NOTE]
> `dispatch` logs `console.warn` (not throws) when no handlers are registered for a command. This is intentional — it makes it easy to spot typos in command names during development without crashing the app.

The `afterHandlers` run **even if no subscribers exist** for the command. This means even a no-op `emit("unknown-command")` will trigger a re-render. In practice this doesn't matter since no state changes, so the view function returns an identical VNode tree and `patchDOM` does nothing.

---

## Example: full subscription lifecycle

```ts
const dispatcher = new Dispatcher()

// Subscribe a reducer
const unsub = dispatcher.subscribe('increment', (payload) => {
  state = { ...state, count: state.count + 1 }
})

// Subscribe the render hook
const unsubAfter = dispatcher.afterEveryCommand(() => {
  scheduleRender()
})

// Dispatch a command from a component
dispatcher.dispatch('increment')
// 1. reducer runs → state updated
// 2. scheduleRender() runs → requestAnimationFrame queued

// Later, on unmount:
unsub()
unsubAfter()
// All references cleaned up
```

---

## Why not just call reducers directly?

Direct calls would tightly couple components to specific reducers. With the Dispatcher:

- Components only know the command **name** (a string)
- Reducers only know the **state shape** and **payload type**
- The Dispatcher is the only shared contract
- Multiple handlers can be registered for the same command without either side knowing
- The after-hook pattern lets `createApp` observe all commands without being coupled to any of them
