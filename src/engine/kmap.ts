import type { Implicant } from "./minimize";
import { covers } from "./minimize";

export const MIN_KMAP_INPUTS = 2;
export const MAX_KMAP_INPUTS = 4;

/**
 * Counts so that each number differs from the next by one bit: 00, 01, 11, 10.
 * K-maps use this order so that neighbouring cells can always combine.
 */
export function grayCode(bitCount: number): number[] {
  if (bitCount === 0) return [0];
  const smaller = grayCode(bitCount - 1);
  const highBit = 2 ** (bitCount - 1);
  // The smaller list, then the same list backwards with the high bit set.
  return [...smaller, ...smaller.toReversed().map((code) => code + highBit)];
}

/** The first inputs label the rows and the rest label the columns. */
export type KMapLayout = {
  rowBits: number;
  columnBits: number;
  rowCodes: number[];
  columnCodes: number[];
};

export function kmapLayout(inputCount: number): KMapLayout {
  const rowBits = Math.floor(inputCount / 2);
  const columnBits = inputCount - rowBits;
  return {
    rowBits,
    columnBits,
    rowCodes: grayCode(rowBits),
    columnCodes: grayCode(columnBits),
  };
}

/** The truth table row shown in each cell, as a grid. */
export function kmapCells({ rowCodes, columnCodes, columnBits }: KMapLayout): number[][] {
  return rowCodes.map((rowCode) =>
    columnCodes.map((columnCode) => rowCode * 2 ** columnBits + columnCode),
  );
}

/** A rectangle of cells, measured in rows and columns. */
export type Rectangle = { row: number; column: number; rowSpan: number; columnSpan: number };

/** Splits positions into unbroken runs: [0, 1, 3] gives 0-1 and 3-3. */
function findRuns(positions: readonly number[]): { start: number; length: number }[] {
  const runs: { start: number; length: number }[] = [];
  for (const position of positions) {
    const last = runs.at(-1);
    if (last && last.start + last.length === position) last.length++;
    else runs.push({ start: position, length: 1 });
  }
  return runs;
}

/**
 * Where to draw one group. The map's edges touch, so a group that wraps
 * around comes back as two rectangles, or four when it is the corners.
 */
export function groupRectangles(implicant: Implicant, layout: KMapLayout): Rectangle[] {
  const matching = (pattern: string, codes: number[]) =>
    codes.flatMap((code, position) => (covers(pattern, code) ? [position] : []));
  const rows = findRuns(matching(implicant.slice(0, layout.rowBits), layout.rowCodes));
  const columns = findRuns(matching(implicant.slice(layout.rowBits), layout.columnCodes));
  return rows.flatMap((row) =>
    columns.map((column) => ({
      row: row.start,
      column: column.start,
      rowSpan: row.length,
      columnSpan: column.length,
    })),
  );
}
