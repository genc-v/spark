# Dispatcher — `dispatcher.ts`

The `Dispatcher` is the event bus that connects user actions to state changes and re-renders. Components call `emit("some-command", payload)` — the dispatcher routes that command to its registered handlers (reducers), then fires a hook that triggers a re-render.

---

## API

### `subscribe(commandName, handler)`

Registers a handler for a command. Returns an unsubscribe function.

```ts
const unsub = dispatcher.subscribe('increment', (payload) => {
  state = reducers.increment(state, payload)
})

unsub() // removes the handler
```

Registering the same handler twice for the same command is a no-op — it won't be called twice.

### `afterEveryCommand(handler)`

Registers a function that runs after **any** command is dispatched, regardless of which command it was. Returns an unsubscribe function.

```ts
const unsub = dispatcher.afterEveryCommand(() => {
  scheduleRender() // re-render after every state change
})
```

`createApp` uses this hook to wire the render cycle to the dispatcher. Every `emit` call → reducers run → after-hook fires → render is scheduled.

### `dispatch(commandName, payload?)`

Fires a command: runs all handlers subscribed to `commandName`, then runs all after-hooks.

```ts
dispatcher.dispatch('add-todo', { text: 'buy milk' })
```

If no handlers are registered for the command, a warning is logged to the console and the after-hooks still fire (so a re-render still happens).

---

## Internals

```ts
class Dispatcher {
  #subs = new Map<string, Handler[]>() // command → handlers
  #afterHandlers: (() => void)[] // run after every command
}
```

Private fields (`#`) mean the handler maps are not accessible from outside the class. `createApp` only interacts with the public API (`subscribe`, `afterEveryCommand`, `dispatch`).

---

## How it fits into the app

```
emit("increment")
  → dispatcher.dispatch("increment")
    → reducer runs: state = reducers.increment(state)
    → afterEveryCommand hook fires
      → scheduleRender() called
        → requestAnimationFrame queued
          → patchDOM runs on next frame
```

The after-hook runs on every command, which is intentional. If multiple commands are dispatched synchronously, `scheduleRender` uses a `isRenderPending` guard to coalesce them into a single `requestAnimationFrame` call — one re-render for the whole batch.

---

## Flow

The dispatcher sits between `emit` (called by components) and the rest of `createApp` (reducers, render scheduling).

```
── setup (createApp) ──────────────────────────────────────────

dispatcher = new Dispatcher()

for each actionName in reducers:
  dispatcher.subscribe(actionName, (payload) => {
    state = reducers[actionName](state, payload)   ← reducer wired up
  })

dispatcher.afterEveryCommand(scheduleRender)        ← render hook wired up


── runtime (user interaction) ──────────────────────────────────

component calls: emit("increment", payload)
  │
  └─ dispatcher.dispatch("increment", payload)
       │
       ├─ this.#subs.get("increment")              ← look up handlers
       │    └─ for each handler: handler(payload)
       │         └─ state = reducers.increment(state, payload)   ← state updated
       │
       └─ this.#afterHandlers.forEach(h => h())    ← after-hooks fire
            └─ scheduleRender()                    [app.ts]
                 ├─ isRenderPending = true
                 └─ requestAnimationFrame(() => {
                       renderApp()                 ← DOM updated next frame
                       isRenderPending = false
                    })
```
