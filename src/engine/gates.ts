import type { GateKind, Signal } from "./types";

/** Flips a signal: 0 becomes 1, 1 becomes 0, and unknown stays unknown. */
export function not(a: Signal): Signal {
  if (a === 0) return 1;
  if (a === 1) return 0;
  return "X";
}

/** 1 only when both inputs are 1. A single 0 forces the result to 0. */
export function and(a: Signal, b: Signal): Signal {
  if (a === 0 || b === 0) return 0;
  if (a === "X" || b === "X") return "X";
  return 1;
}

/** 0 only when both inputs are 0. A single 1 forces the result to 1. */
export function or(a: Signal, b: Signal): Signal {
  if (a === 1 || b === 1) return 1;
  if (a === "X" || b === "X") return "X";
  return 0;
}

export function nand(a: Signal, b: Signal): Signal {
  return not(and(a, b));
}

export function nor(a: Signal, b: Signal): Signal {
  return not(or(a, b));
}

/** 1 when the inputs differ. No input can settle this alone, so any X gives X. */
export function xor(a: Signal, b: Signal): Signal {
  if (a === "X" || b === "X") return "X";
  return a === b ? 0 : 1;
}

export function xnor(a: Signal, b: Signal): Signal {
  return not(xor(a, b));
}

/** Runs the right gate for `kind`. NOT ignores the second input. */
export function evaluateGate(kind: GateKind, a: Signal, b: Signal): Signal {
  switch (kind) {
    case "NOT":
      return not(a);
    case "AND":
      return and(a, b);
    case "OR":
      return or(a, b);
    case "NAND":
      return nand(a, b);
    case "NOR":
      return nor(a, b);
    case "XOR":
      return xor(a, b);
    case "XNOR":
      return xnor(a, b);
  }
}
