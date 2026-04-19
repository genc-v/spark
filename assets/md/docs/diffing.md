# Diff Algorithm

`src/diff.ts` answers the question: _given an old array and a new array, what is the minimum sequence of operations (add, remove, move, noop) that transforms the old into the new?_

This is the heart of child reconciliation. When `patchDOM` needs to update a node's children, it calls `arraysDiffSequence` on the old and new child arrays, then executes each returned operation against the real DOM.

## ARRAY_DIFF_OP

The four possible operations:

```ts
export const ARRAY_DIFF_OP = {
  ADD: 'add',
  REMOVE: 'remove',
  MOVE: 'move',
  NOOP: 'noop', // no change — item stays in place
} as const
```

---

## Operation Types

Each operation describes one step to transform the old list into the new one.

```ts
interface AddOp<T> {
  op: 'add'
  index: number // where to insert in the current (shuffled) array
  item: T
}

interface RemoveOp<T> {
  op: 'remove'
  index: number // where to remove from the current array
  item: T
}

interface MoveOp<T> {
  op: 'move'
  originalIndex: number // where it started before any operations
  from: number // where it is right now (in the current working array)
  index: number // where it needs to go
  item: T
}

interface NoopOp<T> {
  op: 'noop'
  originalIndex: number // where it started
  index: number // where it ended up
  item: T
}

type DiffOp<T> = AddOp<T> | RemoveOp<T> | MoveOp<T> | NoopOp<T>
```

The `originalIndex` field in `MoveOp` and `NoopOp` is essential: `patchDOM` uses it to locate the old VNode in the original old-children array so it can call `patchDOM(oldChild, newChild)` recursively.

---

## arraysDiff(oldArray, newArray)

A **simple set diff** used only for CSS class lists. Returns which classes were added and which were removed. Does not track positions or produce operations — just two arrays.

```ts
export function arraysDiff<T>(oldArray: T[], newArray: T[]) {
  return {
    added: newArray.filter((item) => !oldArray.includes(item)),
    removed: oldArray.filter((item) => !newArray.includes(item)),
  }
}

// Example:
arraysDiff(['btn', 'active'], ['btn', 'disabled'])
// → { added: ["disabled"], removed: ["active"] }
```

---

## ArrayWithOriginalIndices

A helper class that wraps a copy of the old array and tracks where each item originally was, even as items are removed and reordered during the algorithm. This is the data structure that makes `originalIndex` in `MoveOp` and `NoopOp` accurate.

```ts
class ArrayWithOriginalIndices<T> {
  #array: T[] // working copy of the old array, gets mutated
  #originalIndices: number[] // parallel array: originalIndices[i] = original position of array[i]
  #equalsFn: (a: T, b: T) => boolean

  constructor(array: T[], equalsFn: (a: T, b: T) => boolean) {
    this.#array = [...array]
    this.#originalIndices = array.map((_, i) => i) // [0, 1, 2, 3, ...]
    this.#equalsFn = equalsFn
  }
}
```

### isRemoval(index, newArray)

Is the item at `index` in the working array **absent** from `newArray`? If yes, it needs to be removed.

```ts
isRemoval(index: number, newArray: T[]): boolean {
  if (index >= this.length) return false;
  const item = this.#array[index];
  return newArray.findIndex((n) => this.#equalsFn(item, n)) === -1;
}
```

### removeItem(index)

Removes the item from the working array and returns a `RemoveOp`.

```ts
removeItem(index: number): RemoveOp<T> {
  const op = { op: ARRAY_DIFF_OP.REMOVE, index, item: this.#array[index] };
  this.#array.splice(index, 1);
  this.#originalIndices.splice(index, 1);  // keep parallel
  return op;
}
```

### isNoop(index, newArray)

Do the items at position `index` in both the working array and `newArray` match? If yes, nothing needs to happen here.

```ts
isNoop(index: number, newArray: T[]): boolean {
  if (index >= this.length) return false;
  return this.#equalsFn(this.#array[index], newArray[index]);
}
```

### noopItem(index)

Returns a `NoopOp` for the item at `index`, including its original position.

```ts
noopItem(index: number): NoopOp<T> {
  return {
    op: ARRAY_DIFF_OP.NOOP,
    originalIndex: this.originalIndexAt(index),
    index,
    item: this.#array[index],
  };
}
```

### isAddition(item, fromIdx)

Is `item` absent from the working array (starting the search from `fromIdx`)? If yes, it's a new item that needs to be added.

```ts
isAddition(item: T, fromIdx: number): boolean {
  return this.findIndexFrom(item, fromIdx) === -1;
}
```

### addItem(item, index)

Inserts a new item at `index` and returns an `AddOp`. Uses `-1` as the original index since the item didn't exist before.

```ts
addItem(item: T, index: number): AddOp<T> {
  const op = { op: ARRAY_DIFF_OP.ADD, index, item };
  this.#array.splice(index, 0, item);
  this.#originalIndices.splice(index, 0, -1);  // -1 = new item
  return op;
}
```

### moveItem(item, toIndex)

Finds `item` in the working array (searching from `toIndex` forward), moves it to `toIndex`, and returns a `MoveOp`.

```ts
moveItem(item: T, toIndex: number): MoveOp<T> {
  const fromIndex = this.findIndexFrom(item, toIndex);
  const op = {
    op: ARRAY_DIFF_OP.MOVE,
    originalIndex: this.originalIndexAt(fromIndex),
    from: fromIndex,
    index: toIndex,
    item: this.#array[fromIndex],
  };
  const [moved] = this.#array.splice(fromIndex, 1);
  this.#array.splice(toIndex, 0, moved);
  const [origIdx] = this.#originalIndices.splice(fromIndex, 1);
  this.#originalIndices.splice(toIndex, 0, origIdx);
  return op;
}
```

### removeItemsAfter(index)

After the main loop finishes (all new items accounted for), anything remaining in the working array beyond `index` is leftover from the old array and must be removed.

```ts
removeItemsAfter(index: number): RemoveOp<T>[] {
  const ops: RemoveOp<T>[] = [];
  while (this.length > index) {
    ops.push(this.removeItem(index));
  }
  return ops;
}
```

---

## arraysDiffSequence(oldArray, newArray, equalsFn?)

The main algorithm. Iterates the **new** array index by index and decides what to do at each position.

```ts
export function arraysDiffSequence<T>(
  oldArray: T[],
  newArray: T[],
  equalsFn: (a: T, b: T) => boolean = (a, b) => a === b
): DiffOp<T>[] {
  const sequence: DiffOp<T>[] = []
  const array = new ArrayWithOriginalIndices(oldArray, equalsFn)

  for (let index = 0; index < newArray.length; index++) {
    // 1. Is old[index] missing from newArray? Remove it, stay at same index.
    if (array.isRemoval(index, newArray)) {
      sequence.push(array.removeItem(index))
      index-- // stay at same index after removal (items shift left)
      continue
    }

    // 2. Same item at this position? Nothing to do.
    if (array.isNoop(index, newArray)) {
      sequence.push(array.noopItem(index))
      continue
    }

    const item = newArray[index]

    // 3. New item not in old array? Insert it.
    if (array.isAddition(item, index)) {
      sequence.push(array.addItem(item, index))
      continue
    }

    // 4. Item exists elsewhere in old array? Move it here.
    sequence.push(array.moveItem(item, index))
  }

  // 5. Remove any leftover old items that weren't in newArray.
  sequence.push(...array.removeItemsAfter(newArray.length))

  return sequence
}
```

### Step-by-step example

```
oldArray = [A, B, C, D]
newArray = [B, E, A]

Working copy starts as: [A, B, C, D]  originalIndices: [0, 1, 2, 3]

index=0, newArray[0]=B:
  isRemoval? A is in newArray → NO
  isNoop?    working[0]=A, new[0]=B → NO
  isAddition? B is in working → NO
  → MOVE: move B from position 1 to position 0
  working: [B, A, C, D]  originalIndices: [1, 0, 2, 3]
  ops: [MOVE(B, from=1, to=0, originalIndex=1)]

index=1, newArray[1]=E:
  isRemoval? A is in newArray → NO
  isNoop?    working[1]=A, new[1]=E → NO
  isAddition? E is NOT in working → YES
  → ADD: insert E at position 1
  working: [B, E, A, C, D]
  ops: [..., ADD(E, index=1)]

index=2, newArray[2]=A:
  isRemoval? working[2]=A is in newArray → NO
  isNoop?    working[2]=A, new[2]=A → YES
  → NOOP
  ops: [..., NOOP(A, originalIndex=0, index=2)]

Loop ends. Remove leftovers after index 3:
  working[3]=C is not in newArray → REMOVE
  working[3]=D is not in newArray → REMOVE
  ops: [..., REMOVE(C), REMOVE(D)]

Final ops: [MOVE(B), ADD(E), NOOP(A), REMOVE(C), REMOVE(D)]
```

### Complexity

The algorithm is **O(n²)** in the worst case: `findIndexFrom` scans the working array linearly, and it's called once per new item. For small lists (tens of items) this is fast. For large, frequently reordered lists (hundreds of items), this is a known limitation.

> [!WARNING]
> There is no key-based optimization. Unlike React, there is no `key` prop for list items. The diff algorithm works purely by node type and tag equality (via `areNodesEqual` in patch-dom.ts). Reordering large lists will produce more DOM mutations than a keyed algorithm would.
