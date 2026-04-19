import { describe, it, expect, vi } from 'vitest'
import { Dispatcher } from '../dispatcher'

describe('Dispatcher', () => {
  it('calls a subscribed handler when command is dispatched', () => {
    const d = new Dispatcher()
    const handler = vi.fn()
    d.subscribe('do-thing', handler)
    d.dispatch('do-thing', 42)
    expect(handler).toHaveBeenCalledWith(42)
  })

  it('calls multiple handlers for the same command', () => {
    const d = new Dispatcher()
    const h1 = vi.fn()
    const h2 = vi.fn()
    d.subscribe('cmd', h1)
    d.subscribe('cmd', h2)
    d.dispatch('cmd', 'payload')
    expect(h1).toHaveBeenCalledWith('payload')
    expect(h2).toHaveBeenCalledWith('payload')
  })

  it('unsubscribe stops the handler from firing', () => {
    const d = new Dispatcher()
    const handler = vi.fn()
    const unsub = d.subscribe('cmd', handler)
    unsub()
    d.dispatch('cmd')
    expect(handler).not.toHaveBeenCalled()
  })

  it('does not register the same handler twice', () => {
    const d = new Dispatcher()
    const handler = vi.fn()
    d.subscribe('cmd', handler)
    d.subscribe('cmd', handler)
    d.dispatch('cmd')
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('fires afterEveryCommand handlers after each dispatch', () => {
    const d = new Dispatcher()
    const after = vi.fn()
    d.subscribe('cmd', vi.fn())
    d.afterEveryCommand(after)
    d.dispatch('cmd')
    d.dispatch('cmd')
    expect(after).toHaveBeenCalledTimes(2)
  })

  it('afterEveryCommand fires even with no subscribers', () => {
    const d = new Dispatcher()
    const after = vi.fn()
    d.afterEveryCommand(after)
    d.dispatch('unknown-cmd')
    expect(after).toHaveBeenCalledTimes(1)
  })

  it('unsubscribes afterEveryCommand handler', () => {
    const d = new Dispatcher()
    const after = vi.fn()
    d.subscribe('cmd', vi.fn())
    const unsub = d.afterEveryCommand(after)
    unsub()
    d.dispatch('cmd')
    expect(after).not.toHaveBeenCalled()
  })

  it('warns when dispatching to command with no handlers', () => {
    const d = new Dispatcher()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    d.dispatch('nonexistent')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('nonexistent'))
    warn.mockRestore()
  })
})
