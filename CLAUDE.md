# Logic Lab: working rules

A public web app for learning computer engineering by building circuits on an
infinite canvas. See SPEC.md for the goal, milestones and acceptance tests.
Concepts covered so far are in LEARNING.md.

## How we work
- Teach new TypeScript and React ideas when they first appear, comparing them
  to Python. Keep it short and use our own code as the example.
- **The user writes the core engine functions** (evaluation, truth table,
  minimizer, K-map grouping). For each: explain the concept, give the signature
  and failing tests, then wait. Give hints in stages, and show a full solution
  only if asked.
- Start with very small functions and increase the difficulty.
- Claude writes the UI and setup, then walks the user through how it connects
  to the engine.
- Before writing code, give a plan (files, data types, build order) and wait
  for approval.
- Work in small steps: run tests, commit, say how to try it.
- Ask when unclear. Don't add unrequested features.
- Keep LEARNING.md up to date with concepts covered, in the user's words where
  possible.

## Stack
React, TypeScript (strict), Vite, React Flow, Zustand, KaTeX, Vitest.
Static site with no backend or accounts, deployed to GitHub Pages.

## Architecture
- Logic engine is pure TypeScript, no UI imports
- Circuit model is separate from canvas layout
- Wires connect specific pins; signals are 0, 1 or X
- Detect and report feedback loops for now
- Truth tables limited to 12 inputs, with a clear message
- Quine-McCluskey with Petrick's method, supporting don't-cares
- Design for the "Later" list in SPEC.md, but don't build it yet
