import type { Signal } from "./types";

/** Flips a signal: 0 becomes 1, 1 becomes 0, and unknown stays unknown. */
export function not(a: Signal): Signal {
  if (a === 0) return 1;
  if (a === 1) return 0;
  return a
}
