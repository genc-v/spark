# Array Diff Algorithm — `diff.ts`

`diff.ts` answers the question: given an old array and a new array, what is the shortest sequence of add/remove/move operations that turns the old into the new? `patchDOM` uses this to diff a node's children between renders and apply only the changes that are necessary.

---

## Operations

Each operation is one step in the transformation sequence.

```ts
const ARRAY_DIFF_OP = {
  ADD: 'add',
  REMOVE: 'remove',
  MOVE: 'move',
  NOOP: 'noop',
}
```

| Op       | Meaning                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `ADD`    | An item exists in the new array but not the old — insert it at `index`                                                      |
| `REMOVE` | An item exists in the old array but not the new — remove it at `index`                                                      |
| `MOVE`   | An item exists in both but is at the wrong position — move it from `from` to `index`                                        |
| `NOOP`   | An item is in the same position in both arrays — no DOM change needed, but `patchDOM` still recurses to diff its properties |

---

## `arraysDiffSequence(oldArray, newArray, equalsFn?, keyFn?)`

The main algorithm. Returns a `DiffOp[]` sequence that transforms `oldArray` into `newArray`.

```ts
arraysDiffSequence(['a', 'b', 'c'], ['c', 'a'], (a, b) => a === b)
// → REMOVE b (index 1)
// → MOVE c (from 1 → index 0)
// → NOOP a (index 1)
```

`equalsFn` defaults to `===`. For VNodes it uses `areNodesEqual` (same type + same tag/key).

### `keyFn` — the O(n) fast path

An optional fourth argument `keyFn: (item: T) => string` enables two O(1) shortcuts inside `ArrayWithOriginalIndices`:

- **`isRemoval`** — instead of calling `newArray.findIndex` (O(n)), it checks a `Set` pre-built from `newArray` keys at construction time (O(1)).
- **`findIndexFrom`** — instead of scanning with `equalsFn` (O(n) per call), it compares keys directly and stops at the first match, which is O(1) for unique keys.

Without `keyFn`, both operations fall back to the O(n) linear scan, making the algorithm O(n²) overall.

`patchChildren` in `patch-dom.ts` always passes `vnodeKey` as the `keyFn`, so VNode child diffing runs in O(n).

### How it works

The algorithm walks `newArray` index by index, maintaining a working copy of `oldArray` that it mutates as operations are generated. At each index it checks four cases in order:

1. **Remove** — Is the item currently at this index in `oldArray` missing from `newArray`? Remove it, stay at the same index (the array shortened by one).
2. **Noop** — Do old and new have the same item at this index? Do nothing, advance.
3. **Add** — Is the new item completely absent from `oldArray`? Insert it.
4. **Move** — The item exists somewhere later in `oldArray`. Move it here.

After the loop, any items still remaining in the working copy of `oldArray` past the end of `newArray` are removed.

---

## `arraysDiff(oldArray, newArray)`

A simpler helper used for diffing CSS class lists. No positions, no moves — just two sets:

```ts
arraysDiff(['a', 'b'], ['b', 'c'])
// → { added: ["c"], removed: ["a"] }
```

---

## `ArrayWithOriginalIndices` (internal)

A helper class that wraps a mutable copy of `oldArray` and tracks where each item originally came from (before any removals or insertions shifted positions). This is what lets `MOVE` and `NOOP` operations report `originalIndex` correctly even after the array has been mutated during the walk.

Operations like `insertBefore(childNodes[index])` in `patchDOM` depend on the current position, while `patchDOM`'s own recursion (`patchDOM(oldChildren[originalIndex], ...)`) needs the original position to find the right old VNode. Both are available in every operation object.

---

## Flow

`arraysDiffSequence` is called by `patchChildren` inside `patchDOM`. It never touches the DOM — it only produces a list of operations that `patchDOM` then executes.

```
patchDOM → patchChildren(oldVdom, newVdom, state, emit)
  │
  ├─ oldChildren = extractChildren(oldVdom)           [h.ts] flatten fragments
  ├─ newChildren = extractChildren(newVdom)
  │
  └─ diffSeq = arraysDiffSequence(oldChildren, newChildren, areNodesEqual)
       │
       ├─ array = new ArrayWithOriginalIndices(oldChildren)   ← mutable working copy
       │
       └─ for index = 0 to newChildren.length - 1:
            │
            ├─ array.isRemoval(index, newChildren)?
            │    YES → array.removeItem(index) → RemoveOp
            │          index--  (stay at same position, array shortened)
            │
            ├─ array.isNoop(index, newChildren)?
            │    YES → array.noopItem(index) → NoopOp
            │
            ├─ array.isAddition(newChildren[index], index)?
            │    YES → array.addItem(item, index) → AddOp
            │
            └─ else → array.moveItem(item, index) → MoveOp
                       (item exists in old array, just at wrong position)
       │
       └─ array.removeItemsAfter(newChildren.length) → remaining RemoveOps

  ↓ diffSeq returned to patchChildren

  for each op:
    ADD    → mountDOM(op.item, parentEl, op.index)
    REMOVE → destroyDOM(op.item)
    MOVE   → parentEl.insertBefore(el, childNodes[op.index])
              patchDOM(oldChildren[op.originalIndex], newChildren[op.index], ...)
    NOOP   → patchDOM(oldChildren[op.originalIndex], newChildren[op.index], ...)
```

`arraysDiff` (the simpler helper) is only called inside `patchClasses` in `patch-dom.ts` to diff CSS class name arrays.
