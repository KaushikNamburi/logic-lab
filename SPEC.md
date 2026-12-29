# Logic Lab: spec

## Goal
A public web app for learning the basics of computer engineering and
architecture by building circuits on an infinite pan/zoom canvas. It is also a
portfolio piece, and its author should understand how all of it works.

## Milestone 1: combinational analysis
- Palette: INPUT, OUTPUT, AND, OR, NOT, NAND, NOR, XOR, XNOR
- Parts are added by dragging them from the palette onto the canvas. Clicking one
  does nothing, but Enter and Space still add it for keyboard users
- Wire, move, delete, undo/redo
- Wires are drawn by clicking: a pin to start, empty canvas for each corner, and
  a pin or another wire to finish. Ending on a wire makes a junction (a dot);
  crossing one doesn't
- Autosave in the browser, plus export/import as JSON
- Toggle inputs and see wire values update live
- Per output: truth table, K-map (2-4 variables) with groupings, minimal SOP
  and POS with the steps shown so a student can follow them

### Acceptance tests
- XOR: SOP = AB' + A'B, POS = (A+B)(A'+B')
- Full adder: Cout = AB + A·Cin + B·Cin; Sum has four 3-literal terms
- Minimized results match the truth table for all functions up to 4 variables
- Export then import gives an identical circuit

## Later (design for this, don't build it yet)
Flip-flops, clocks, state tables and diagrams, timing diagrams, reusable nested
blocks, critical path, hazards, equivalence checking, desktop app
