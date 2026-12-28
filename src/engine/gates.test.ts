import { describe, expect, test } from "vitest";
import { and, not, or } from "./gates";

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
