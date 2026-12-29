# What I've learned

Concepts from building Logic Lab. Claude drafted these notes. Rewrite each one
in your own words once it makes sense, and delete the draft.

## Digital logic

- **X means unknown**, such as an unconnected pin. `0 AND X` is 0, because the
  answer is 0 whichever value X turns out to be. `1 AND X` is X, because it
  depends. ([gates.ts](src/engine/gates.ts))
- **Controlling value**: the input that settles a gate by itself. It is 0 for
  AND and 1 for OR. XOR has none, so any X makes it X.
- **Evaluating a circuit**: start every pin at X. When an output changes, pass
  the value along its wires and recheck what it feeds. This is called
  event-driven simulation. ([evaluate.ts](src/engine/evaluate.ts))
- **Row number = inputs in binary**: row 5 is 101, so A=1, B=0, C=1.
  ([truthTable.ts](src/engine/truthTable.ts))
- **Quine-McCluskey**: combine terms that differ in one bit until nothing
  combines. What is left are the prime implicants. A prime is essential when it
  is the only one covering some row. ([minimize.ts](src/engine/minimize.ts))
- **Petrick's method**: picks the cheapest primes for the rows that the
  essential ones miss. It grows very fast, which is why we stop at 5 inputs.
- **POS from SOP**: solve for the 0s to get F', then use De Morgan's law to flip
  it into a POS for F. ([expression.ts](src/engine/expression.ts))
- **Junctions**: a dot means wires are joined and carry the same signal. Wires
  that cross without a dot are separate. One output can feed many inputs, but
  two outputs must never drive the same wire.
  ([wirePath.ts](src/wiring/wirePath.ts))
- **Gray code**: 00, 01, 11, 10 changes one bit at a time, so neighbours on a
  K-map can always combine. ([kmap.ts](src/engine/kmap.ts))

## TypeScript, compared to Python

| Idea | Python | TypeScript, in our code |
|---|---|---|
| A few allowed values | `Literal[0, 1, "X"]` | `type Signal = 0 \| 1 \| "X"` |
| Comparing | `==` | `===` (`==` converts types first) |
| A record | `@dataclass` or `TypedDict` | `type Wire = { id: string; ... }` |
| Dictionary | `dict[str, Signal]` | `Map<string, Signal>` |
| List comprehension | `[f(x) for x in xs if ok(x)]` | `xs.filter(ok).map(f)` |
| Value or default | `d.get(key, "X")` | `map.get(key) ?? "X"` |
| Format string | `f"{id}:{pin}"` | `` `${id}:${pin}` `` |

- **Narrowing**: after `if (a === 0) return 1;`, TypeScript knows `a` can't be 0
  any more.
- **Result types**: `truthTable` returns `{ ok: true, table }` or
  `{ ok: false, inputCount }`. You must check `ok` before using `table`, so the
  error case can't be forgotten.
- **Not changing data in place**: `{ ...circuit, wires: newWires }` makes a copy
  with one part replaced. Undo works by keeping the old copies.

## React

- **Component**: a function that takes data and returns what the page should
  look like. When the data changes, React runs it again and updates the page.
- **State** (`useState`): data one component remembers, such as the SOP/POS
  choice in [AnalysisPanel.tsx](src/ui/AnalysisPanel.tsx).
- **Store** (Zustand): data many components share. The circuit lives in
  [projectStore.ts](src/store/projectStore.ts).
- **`useMemo`**: redoes slow work only when its inputs change, like
  `functools.lru_cache` with room for one answer.
- **Custom hook**: a function whose name starts with `use`, which keeps state for
  a component. [useWireTool.ts](src/ui/useWireTool.ts) remembers the wire you
  are drawing.
- **Pointer events**: one set of events for mouse, pen and touch. Dragging a part
  is `onPointerDown`, then `onPointerMove`, then `onPointerUp`. *Capturing* the
  pointer keeps the events coming after it leaves the button.
  ([Palette.tsx](src/ui/Palette.tsx))
- **Context**: hands a value to everything below without passing it through each
  layer. [App.tsx](src/ui/App.tsx) shares live pin values this way.

## How it fits together

1. You click a switch. The button calls `toggleInput` in the store.
2. The store changes, so `App.tsx` runs again and calls `evaluateCircuit`.
3. The new pin values go out through context, and the wires change colour.
4. When the circuit itself changes, `AnalysisPanel.tsx` calls `truthTable`, then
   `minimize`, then `toExpression`, and draws the results.

The engine never imports anything from `ui/` or `store/`. That is why it can be
tested without a browser.
