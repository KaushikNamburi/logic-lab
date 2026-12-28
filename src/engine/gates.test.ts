import { describe, expect, test } from "vitest";
import { and, evaluateGate, not, or } from "./gates";
import type { GateKind, Signal } from "./types";

describe("not", () => {
  test("turns 0 into 1", () => {
    expect(not(0)).toBe(1);
  });

  test("turns 1 into 0", () => {
    expect(not(1)).toBe(0);
  });

  test("keeps X as X, because the opposite of unknown is unknown", () => {
    expect(not("X")).toBe("X");
  });
});

describe("and", () => {
  test("matches the AND truth table for known inputs", () => {
    expect(and(0, 0)).toBe(0);
    expect(and(0, 1)).toBe(0);
    expect(and(1, 0)).toBe(0);
    expect(and(1, 1)).toBe(1);
  });

  test("is 0 when either input is 0, even if the other is unknown", () => {
    expect(and(0, "X")).toBe(0);
    expect(and("X", 0)).toBe(0);
  });

  test("is X when the unknown input decides the answer", () => {
    expect(and(1, "X")).toBe("X");
    expect(and("X", 1)).toBe("X");
    expect(and("X", "X")).toBe("X");
  });
});

describe("or", () => {
  test("matches the OR truth table for known inputs", () => {
    expect(or(0, 0)).toBe(0);
    expect(or(0, 1)).toBe(1);
    expect(or(1, 0)).toBe(1);
    expect(or(1, 1)).toBe(1);
  });

  test("is 1 when either input is 1, even if the other is unknown", () => {
    expect(or(1, "X")).toBe(1);
    expect(or("X", 1)).toBe(1);
  });

  test("is X when the unknown input decides the answer", () => {
    expect(or(0, "X")).toBe("X");
    expect(or("X", 0)).toBe("X");
    expect(or("X", "X")).toBe("X");
  });
});

describe("evaluateGate", () => {
  // Outputs for inputs 00, 01, 10, 11, then 0X, 1X, XX.
  const expected: Record<GateKind, Signal[]> = {
    AND: [0, 0, 0, 1, 0, "X", "X"],
    OR: [0, 1, 1, 1, "X", 1, "X"],
    NAND: [1, 1, 1, 0, 1, "X", "X"],
    NOR: [1, 0, 0, 0, "X", 0, "X"],
    XOR: [0, 1, 1, 0, "X", "X", "X"],
    XNOR: [1, 0, 0, 1, "X", "X", "X"],
    NOT: [1, 1, 0, 0, 1, 0, "X"],
  };
  const inputs: [Signal, Signal][] = [
    [0, 0], [0, 1], [1, 0], [1, 1], [0, "X"], [1, "X"], ["X", "X"],
  ];
  test.each(Object.entries(expected))("%s", (kind, outputs) => {
    expect(inputs.map(([a, b]) => evaluateGate(kind as GateKind, a, b))).toEqual(outputs);
  });
});
