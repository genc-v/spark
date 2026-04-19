import { describe, it, expect } from 'vitest'
import { arraysDiff, arraysDiffSequence, ARRAY_DIFF_OP } from '../diff'

describe('arraysDiff', () => {
  it('detects additions', () => {
    const { added, removed } = arraysDiff([1, 2], [1, 2, 3])
    expect(added).toEqual([3])
    expect(removed).toEqual([])
  })

  it('detects removals', () => {
    const { added, removed } = arraysDiff([1, 2, 3], [1, 2])
    expect(added).toEqual([])
    expect(removed).toEqual([3])
  })

  it('handles both add and remove', () => {
    const { added, removed } = arraysDiff(['a', 'b'], ['b', 'c'])
    expect(added).toEqual(['c'])
    expect(removed).toEqual(['a'])
  })

  it('returns empty for identical arrays', () => {
    const { added, removed } = arraysDiff([1, 2], [1, 2])
    expect(added).toEqual([])
    expect(removed).toEqual([])
  })
})

describe('arraysDiffSequence', () => {
  it('produces noops for identical arrays', () => {
    const ops = arraysDiffSequence(['a', 'b'], ['a', 'b'])
    expect(ops.every((op) => op.op === ARRAY_DIFF_OP.NOOP)).toBe(true)
  })

  it('adds new item at the end', () => {
    const ops = arraysDiffSequence(['a'], ['a', 'b'])
    const add = ops.find((op) => op.op === ARRAY_DIFF_OP.ADD)
    expect(add).toBeDefined()
    expect(add!.item).toBe('b')
  })

  it('adds new item at the start', () => {
    const ops = arraysDiffSequence(['b'], ['a', 'b'])
    const add = ops.find((op) => op.op === ARRAY_DIFF_OP.ADD)
    expect(add).toBeDefined()
    expect(add!.item).toBe('a')
    expect(add!.index).toBe(0)
  })

  it('removes an item', () => {
    const ops = arraysDiffSequence(['a', 'b', 'c'], ['a', 'c'])
    const remove = ops.find((op) => op.op === ARRAY_DIFF_OP.REMOVE)
    expect(remove).toBeDefined()
    expect(remove!.item).toBe('b')
  })

  it('removes all items', () => {
    const ops = arraysDiffSequence(['a', 'b'], [])
    expect(ops.every((op) => op.op === ARRAY_DIFF_OP.REMOVE)).toBe(true)
    expect(ops).toHaveLength(2)
  })

  it('adds all items from empty', () => {
    const ops = arraysDiffSequence([], ['a', 'b'])
    expect(ops.every((op) => op.op === ARRAY_DIFF_OP.ADD)).toBe(true)
    expect(ops).toHaveLength(2)
  })

  it('moves an item', () => {
    const ops = arraysDiffSequence(['a', 'b', 'c'], ['c', 'a', 'b'])
    const move = ops.find((op) => op.op === ARRAY_DIFF_OP.MOVE)
    expect(move).toBeDefined()
    expect(move!.item).toBe('c')
  })

  it('uses custom equality function', () => {
    const eq = (a: { id: number }, b: { id: number }) => a.id === b.id
    const old = [{ id: 1 }, { id: 2 }]
    const next = [{ id: 2 }, { id: 1 }]
    const ops = arraysDiffSequence(old, next, eq)
    const nonNoop = ops.filter((op) => op.op !== ARRAY_DIFF_OP.NOOP)
    expect(nonNoop.length).toBeGreaterThan(0)
  })

  it('handles replacement (remove + add)', () => {
    const ops = arraysDiffSequence(['a'], ['b'])
    const remove = ops.find((op) => op.op === ARRAY_DIFF_OP.REMOVE)
    const add = ops.find((op) => op.op === ARRAY_DIFF_OP.ADD)
    expect(remove?.item).toBe('a')
    expect(add?.item).toBe('b')
  })
})
