// dispatcher.ts -- A simple command/event bus
//
// The dispatcher connects user actions to state changes:
//   1. Components call emit("add-todo", payload)
//   2. The dispatcher looks up handlers subscribed to "add-todo"
//   3. Each handler runs (typically a reducer that updates state)
//   4. After all handlers run, "after every command" hooks fire
//      (this is how the renderer knows to re-render)

type Handler = (payload?: unknown) => void

export class Dispatcher {
  #subs = new Map<string, Handler[]>() // command name -> handlers
  #afterHandlers: (() => void)[] = [] // run after every command

  // Register a handler for a command. Returns an unsubscribe function.
  subscribe(commandName: string, handler: Handler): () => void {
    if (!this.#subs.has(commandName)) {
      this.#subs.set(commandName, [])
    }
    const handlers = this.#subs.get(commandName)!
    if (handlers.includes(handler)) return () => {}

    handlers.push(handler)
    return () => {
      const idx = handlers.indexOf(handler)
      handlers.splice(idx, 1)
    }
  }

  // Register a function that runs after ANY command is dispatched.
  // The framework uses this to trigger re-renders.
  afterEveryCommand(handler: () => void): () => void {
    this.#afterHandlers.push(handler)
    return () => {
      const idx = this.#afterHandlers.indexOf(handler)
      this.#afterHandlers.splice(idx, 1)
    }
  }

  // Fire a command: run its handlers, then run after-hooks
  dispatch(commandName: string, payload?: unknown) {
    if (this.#subs.has(commandName)) {
      this.#subs.get(commandName)!.forEach((handler) => handler(payload))
    } else {
      console.warn(`No handlers for command: ${commandName}`)
    }
    this.#afterHandlers.forEach((handler) => handler())
  }
}
