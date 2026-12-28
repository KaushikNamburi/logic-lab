import { describe, expect, test } from "vitest";
import { grayCode, groupRectangles, kmapCells, kmapLayout } from "./kmap";
import { covers } from "./minimize";

test("grayCode changes one bit at a time", () => {
  expect(grayCode(1)).toEqual([0, 1]);
  expect(grayCode(2)).toEqual([0, 1, 3, 2]);
  expect(grayCode(3)).toEqual([0, 1, 3, 2, 6, 7, 5, 4]);
});

test("kmapCells matches the textbook 4-variable map", () => {
  expect(kmapCells(kmapLayout(4))).toEqual([
    [0, 1, 3, 2],
    [4, 5, 7, 6],
    [12, 13, 15, 14],
    [8, 9, 11, 10],
  ]);
  expect(kmapCells(kmapLayout(3))).toEqual([[0, 1, 3, 2], [4, 5, 7, 6]]);
});

describe("groupRectangles", () => {
  test("a plain block", () => {
    expect(groupRectangles("-1-1", kmapLayout(4))).toEqual([
      { row: 1, column: 1, rowSpan: 2, columnSpan: 2 },
    ]);
  });
  test("the four corners", () => {
    expect(groupRectangles("-0-0", kmapLayout(4))).toHaveLength(4);
  });

  test("always draws exactly the cells the term covers", () => {
    for (const n of [2, 3, 4]) {
      const layout = kmapLayout(n);
      const cells = kmapCells(layout);
      for (let code = 0; code < 3 ** n; code++) {
        const term = code.toString(3).padStart(n, "0").replaceAll("2", "-");
        const drawn = groupRectangles(term, layout).flatMap((r) =>
          cells.slice(r.row, r.row + r.rowSpan).flatMap((row) => row.slice(r.column, r.column + r.columnSpan)),
        );
        const expected = cells.flat().filter((row) => covers(term, row));
        expect(drawn.toSorted((a, b) => a - b)).toEqual(expected.toSorted((a, b) => a - b));
      }
    }
  });
});
