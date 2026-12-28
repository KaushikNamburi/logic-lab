# Logic Lab: working rules

A public web app for learning computer engineering by building circuits on an
infinite canvas. See SPEC.md for the goal, milestones and acceptance tests.
Concepts covered so far are in LEARNING.md.

## How we work
- Teach new TypeScript and React ideas when they first appear, comparing them
  to Python. Keep it short and use our own code as the example.
- **Claude writes all the code, including the engine.** For critical points worth
  practising, build the full working version first. At the end, blank those
  functions on a separate `practice` branch to redo by hand. `main` always works.
- For practice functions: explain the concept, give the signature and tests,
  then wait. Give hints in stages, and show a full solution only if asked.
- After building something, explain how the UI connects to the engine.
- Before writing code, give a plan (files, data types, build order) and wait
  for approval.
- Work in small steps: run tests, commit, say how to try it.
- Ask when unclear. Don't add unrequested features.
- Keep LEARNING.md up to date with the concepts covered.

## Stack
React, TypeScript (strict), Vite, React Flow, Zustand, KaTeX, Vitest.
Static site with no backend or accounts, deployed to GitHub Pages.

## Architecture
- Logic engine is pure TypeScript, no UI imports
- Circuit model is separate from canvas layout
- Wires connect specific pins; signals are 0, 1 or X
- Every wire runs from an output pin to an input pin. A branch is a second wire
  from the same output that retraces the first one's corners, so junction dots
  are worked out from the paths (src/wiring) and never stored
- Detect and report feedback loops for now
- Truth tables limited to 12 inputs, with a clear message
- Minimizing limited to 5 inputs: at 6, Petrick's method sometimes took over 10
  seconds
- Quine-McCluskey with Petrick's method, supporting don't-cares
- Design for the "Later" list in SPEC.md, but don't build it yet

## Notes
- React Flow is version 13, which differs from most examples online: the change
  handlers get a changeset (`changes.applyTo(nodes)`), and light or dark mode is
  `forceColorMode`. Check `node_modules/@xyflow/react/dist/index.d.ts`.
- Unknown props on `<ReactFlow>` are not type errors, so check the browser
  console after adding one.
