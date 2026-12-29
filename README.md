# Logic Lab

Build logic circuits in your browser and see how they simplify.

**[Try it live](https://kaushiknamburi.github.io/logic-lab/)** (no install or account needed)

[![A full adder in Logic Lab, with its K-map and simplest form beside it](docs/full-adder.jpg)](https://kaushiknamburi.github.io/logic-lab/)

## What it does

- **Build** circuits from inputs, outputs and seven kinds of gate on an infinite
  canvas.
- **Watch** signals change as you switch inputs between 0 and 1. Anything not
  wired up yet shows as X (unknown).
- **Analyse** each output: its truth table, its K-map with the groups drawn on,
  and its simplest sum of products (SOP) and product of sums (POS).
- **Follow the working.** Every step of the simplification is shown, not just
  the answer.
- **Keep your work.** Circuits save in your browser, and you can export and
  import them as files.

## How to use it

1. Drag parts from the palette onto the canvas.
2. Click a pin to start a wire. Click empty canvas to add a corner, then click
   another pin to finish.
3. To branch off a wire, start from the input you want to feed and finish on the
   wire. A dot marks the junction. Wires that cross without a dot aren't joined.
4. Click an input's 0 or 1 to switch it.

| Key | What it does |
|---|---|
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Delete | Remove what's selected |
| Esc | Cancel the wire you're drawing |
| Backspace | Remove the last corner while drawing |

## Limits

- Truth tables go up to 12 inputs, simplification up to 5, and K-maps cover 2 to 4.
- Circuits with feedback loops, such as latches, are detected but not simulated.

## How it works

The logic engine is plain TypeScript and knows nothing about the screen, so it
can be tested on its own. The interface passes it a circuit and draws the result.

| Folder | What's in it |
|---|---|
| `src/engine` | Gates, evaluation, truth tables, K-maps and simplification |
| `src/wiring` | Wire paths, corners and junctions |
| `src/store` | The current circuit, undo and autosave |
| `src/io` | Reading and checking saved files |
| `src/ui` | The React interface |

Simplification uses the Quine-McCluskey algorithm with Petrick's method, so the
answer has as few terms as possible.

Built with React, TypeScript, Vite, React Flow, Zustand and KaTeX, and tested
with Vitest.

## Run it yourself

You need [Node.js](https://nodejs.org) 24, or 22.12 and later versions of 22.

```
git clone https://github.com/KaushikNamburi/logic-lab.git
cd logic-lab
npm install
npm run dev
```

Then open http://localhost:5173. Run the tests with `npm test`.
