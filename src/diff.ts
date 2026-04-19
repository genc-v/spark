// diff.ts -- Array diffing algorithm
//
// Given an old array and a new array, figure out a list of
// add/remove/move/noop operations that turn the old into the new.
//
// This is the heart of the reconciliation algorithm.
// It's used to diff children of a DOM node between renders.
//
// How it works:
//   Walk through the new array index by index.
//   At each index, check (in order):
//     1. Is the old item gone from the new array?  -> remove it
//     2. Are old and new the same here?            -> noop (do nothing)
//     3. Is the new item not in the old array?     -> add it
//     4. Otherwise                                 -> move it here
//   After the loop, remove any leftover old items.
//
// Performance:
//   Without keyFn: O(n²) — each step does a linear scan of the working array.
//   With keyFn:    O(n)  — isRemoval uses a pre-built Set; findIndexFrom uses
//                          key comparison and terminates at the first match.

// When comparing two lists of children, we figure out what happened
// to each item: was it added, removed, moved, or left alone?
export const ARRAY_DIFF_OP = {
  ADD: 'add',
  REMOVE: 'remove',
  MOVE: 'move',
  NOOP: 'noop',
} as const

// ── Operation types ──
// Each describes one step to transform the old list into the new one.

export interface AddOp<T> {
  op: typeof ARRAY_DIFF_OP.ADD
  index: number // where to insert
  item: T
}

export interface RemoveOp<T> {
  op: typeof ARRAY_DIFF_OP.REMOVE
  index: number // where to remove from
  item: T
}

export interface MoveOp<T> {
  op: typeof ARRAY_DIFF_OP.MOVE
  originalIndex: number // where it started before any operations
  from: number // where it is right now
  index: number // where it needs to go
  item: T
}

export interface NoopOp<T> {
  op: typeof ARRAY_DIFF_OP.NOOP
  originalIndex: number // where it started
  index: number // where it ended up
  item: T
}

export type DiffOp<T> = AddOp<T> | RemoveOp<T> | MoveOp<T> | NoopOp<T>

// ── Simple helpers ──

// Compares two arrays: what was added? what was removed?
// Used for diffing CSS class lists.
export function arraysDiff<T>(oldArray: T[], newArray: T[]) {
  return {
    added: newArray.filter((item) => !oldArray.includes(item)),
    removed: oldArray.filter((item) => !newArray.includes(item)),
  }
}

// ── The big diff algorithm ──

// Helper class: wraps a copy of the old array and tracks where
// each item originally was (before we start shuffling things around).
class ArrayWithOriginalIndices<T> {
  #array: T[]
  #originalIndices: number[]
  #equalsFn: (a: T, b: T) => boolean
  #keyFn?: (item: T) => string
  // Keys present in newArray — enables O(1) isRemoval checks.
  #newKeySet?: Set<string>

  constructor(
    array: T[],
    equalsFn: (a: T, b: T) => boolean,
    keyFn?: (item: T) => string,
    newArray?: T[]
  ) {
    this.#array = [...array] // work on a copy
    this.#originalIndices = array.map((_, i) => i)
    this.#equalsFn = equalsFn
    this.#keyFn = keyFn
    if (keyFn && newArray) {
      this.#newKeySet = new Set(newArray.map(keyFn))
    }
  }

  get length() {
    return this.#array.length
  }

  // O(1) when keyFn is provided (Set lookup), O(n) fallback otherwise.
  isRemoval(index: number, newArray: T[]): boolean {
    if (index >= this.length) return false
    if (this.#keyFn && this.#newKeySet) {
      return !this.#newKeySet.has(this.#keyFn(this.#array[index]))
    }
    const item = this.#array[index]
    return newArray.findIndex((n) => this.#equalsFn(item, n)) === -1
  }

  removeItem(index: number): RemoveOp<T> {
    const op: RemoveOp<T> = {
      op: ARRAY_DIFF_OP.REMOVE,
      index,
      item: this.#array[index],
    }
    this.#array.splice(index, 1)
    this.#originalIndices.splice(index, 1)
    return op
  }

  isNoop(index: number, newArray: T[]): boolean {
    if (index >= this.length) return false
    return this.#equalsFn(this.#array[index], newArray[index])
  }

  originalIndexAt(index: number): number {
    return this.#originalIndices[index]
  }

  noopItem(index: number): NoopOp<T> {
    return {
      op: ARRAY_DIFF_OP.NOOP,
      originalIndex: this.originalIndexAt(index),
      index,
      item: this.#array[index],
    }
  }

  isAddition(item: T, fromIdx: number): boolean {
    return this.findIndexFrom(item, fromIdx) === -1
  }

  // Find `item` in the array, searching from `fromIndex` onward.
  // O(1) for unique keys when keyFn is provided; O(n) fallback otherwise.
  findIndexFrom(item: T, fromIndex: number): number {
    if (this.#keyFn) {
      const k = this.#keyFn(item)
      for (let i = fromIndex; i < this.length; i++) {
        if (this.#keyFn(this.#array[i]) === k) return i
      }
      return -1
    }
    for (let i = fromIndex; i < this.length; i++) {
      if (this.#equalsFn(item, this.#array[i])) return i
    }
    return -1
  }

  addItem(item: T, index: number): AddOp<T> {
    const op: AddOp<T> = { op: ARRAY_DIFF_OP.ADD, index, item }
    this.#array.splice(index, 0, item)
    this.#originalIndices.splice(index, 0, -1) // -1 = didn't exist before
    return op
  }

  moveItem(item: T, toIndex: number): MoveOp<T> {
    const fromIndex = this.findIndexFrom(item, toIndex)
    const op: MoveOp<T> = {
      op: ARRAY_DIFF_OP.MOVE,
      originalIndex: this.originalIndexAt(fromIndex),
      from: fromIndex,
      index: toIndex,
      item: this.#array[fromIndex],
    }
    const [moved] = this.#array.splice(fromIndex, 1)
    this.#array.splice(toIndex, 0, moved)
    const [origIdx] = this.#originalIndices.splice(fromIndex, 1)
    this.#originalIndices.splice(toIndex, 0, origIdx)
    return op
  }

  removeItemsAfter(index: number): RemoveOp<T>[] {
    const ops: RemoveOp<T>[] = []
    while (this.length > index) {
      ops.push(this.removeItem(index))
    }
    return ops
  }
}

export function arraysDiffSequence<T>(
  oldArray: T[],
  newArray: T[],
  equalsFn: (a: T, b: T) => boolean = (a, b) => a === b,
  // Optional key extractor. When provided, isRemoval and findIndexFrom run in
  // O(1) for unique keys instead of O(n), making the whole algorithm O(n).
  keyFn?: (item: T) => string
): DiffOp<T>[] {
  const sequence: DiffOp<T>[] = []
  const array = new ArrayWithOriginalIndices(oldArray, equalsFn, keyFn, newArray)

  for (let index = 0; index < newArray.length; index++) {
    // 1. Old item doesn't exist in new array? Remove it, stay at same index.
    if (array.isRemoval(index, newArray)) {
      sequence.push(array.removeItem(index))
      index--
      continue
    }

    // 2. Same item at this position? Nothing to do.
    if (array.isNoop(index, newArray)) {
      sequence.push(array.noopItem(index))
      continue
    }

    const item = newArray[index]

    // 3. New item isn't in old array? Insert it.
    if (array.isAddition(item, index)) {
      sequence.push(array.addItem(item, index))
      continue
    }

    // 4. Item exists somewhere else in old array? Move it here.
    sequence.push(array.moveItem(item, index))
  }

  // 5. Anything left in old array doesn't belong. Remove it.
  sequence.push(...array.removeItemsAfter(newArray.length))
  return sequence
}
