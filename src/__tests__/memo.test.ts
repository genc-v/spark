import { describe, it, expect, vi } from 'vitest'
import { memo } from '../memo'
import { h } from '../h'

describe('memo', () => {
  it('calls the component on first render', () => {
    const fn = vi.fn((props: { x: number }) => h('div', {}, [String(props.x)]))
    const Memoized = memo(fn)
    Memoized({ x: 1 })
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('returns same vnode reference when props are unchanged', () => {
    const fn = vi.fn((_props: { x: number }) => h('div'))
    const Memoized = memo(fn)
    const first = Memoized({ x: 1 })
    const second = Memoized({ x: 1 })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(second).toBe(first)
  })

  it('re-renders when a prop changes', () => {
    const fn = vi.fn((_props: { x: number }) => h('div'))
    const Memoized = memo(fn)
    Memoized({ x: 1 })
    Memoized({ x: 2 })
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('re-renders when a prop is added', () => {
    const fn = vi.fn((_props: Record<string, number>) => h('div'))
    const Memoized = memo(fn)
    Memoized({ x: 1 })
    Memoized({ x: 1, y: 2 })
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('re-renders when a prop is removed', () => {
    const fn = vi.fn((_props: Record<string, number>) => h('div'))
    const Memoized = memo(fn)
    Memoized({ x: 1, y: 2 })
    Memoized({ x: 1 })
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('does shallow comparison (object prop always triggers re-render)', () => {
    const fn = vi.fn((_props: { obj: object }) => h('div'))
    const Memoized = memo(fn)
    Memoized({ obj: { a: 1 } })
    Memoized({ obj: { a: 1 } }) // different reference
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('same object reference does not trigger re-render', () => {
    const obj = { a: 1 }
    const fn = vi.fn((_props: { obj: object }) => h('div'))
    const Memoized = memo(fn)
    Memoized({ obj })
    Memoized({ obj })
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
