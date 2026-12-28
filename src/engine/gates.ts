import type { Signal } from "./types";

/** Flips a signal: 0 becomes 1, 1 becomes 0, and unknown stays unknown. */
export function not(a: Signal): Signal {
  if (a === 0) return 1;
  if (a === 1) return 0;
  return "X";
}

/** 1 only when both inputs are 1. A single 0 forces the result to 0. */
export function and(a: Signal, b: Signal): Signal {
  if(a===0 || b===0) return 0;
  if(a==="X" || b==="X") return "X";
  return 1;
}

/** 0 only when both inputs are 0. A single 1 forces the result to 1. */
export function or(a: Signal, b: Signal): Signal {
if(a===1 || b===1) return 1;
if(a==="X" || b==="X") return "X";
else return 0;
}
