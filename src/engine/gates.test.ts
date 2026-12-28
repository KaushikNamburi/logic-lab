import { describe, expect, test } from "vitest";
import { not } from "./gates";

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
