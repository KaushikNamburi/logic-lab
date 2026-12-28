import { useId } from "react";
import type { Implicant } from "../engine/minimize";
import { groupRectangles, kmapCells, kmapLayout } from "../engine/kmap";
import type { Rectangle } from "../engine/kmap";
import { rowToImplicant } from "../engine/minimize";
import type { Signal } from "../engine/types";

const CELL = 46;
const MARGIN = 46;
const OVERHANG = 12;

export const GROUP_COLORS = [
  "#2563eb", "#ea580c", "#9333ea", "#0d9488", "#db2777", "#65a30d", "#dc2626", "#475569",
];
export const groupColor = (i: number) => GROUP_COLORS[i % GROUP_COLORS.length] ?? "#475569";

type Props = { names: string[]; outputs: Signal[]; groups: Implicant[]; currentRow: number };

/** One piece of a group. Pieces that wrap run off the edge, so they look open. */
function GroupPiece({
  piece,
  inset,
  color,
  wrapsRows,
  wrapsColumns,
  size,
}: {
  piece: Rectangle;
  inset: number;
  color: string;
  wrapsRows: boolean;
  wrapsColumns: boolean;
  size: { rows: number; columns: number };
}) {
  const edge = (wraps: boolean, atEdge: boolean) => (wraps && atEdge ? -OVERHANG : inset);
  const left = edge(wrapsColumns, piece.column === 0);
  const right = edge(wrapsColumns, piece.column + piece.columnSpan === size.columns);
  const top = edge(wrapsRows, piece.row === 0);
  const bottom = edge(wrapsRows, piece.row + piece.rowSpan === size.rows);
  return (
    <rect
      x={MARGIN + piece.column * CELL + left}
      y={MARGIN + piece.row * CELL + top}
      width={piece.columnSpan * CELL - left - right}
      height={piece.rowSpan * CELL - top - bottom}
      rx={10}
      fill={color}
      fillOpacity={0.1}
      stroke={color}
      strokeWidth={2.5}
    />
  );
}

export function KMapView({ names, outputs, groups, currentRow }: Props) {
  const clipId = useId();
  const layout = kmapLayout(names.length);
  const cells = kmapCells(layout);
  const size = { rows: layout.rowCodes.length, columns: layout.columnCodes.length };
  const width = size.columns * CELL;
  const height = size.rows * CELL;
  const nameList = (list: string[]) => list.join(list.some((name) => name.length > 1) ? "," : "");

  return (
    <svg
      className="kmap"
      width={MARGIN + width + 8}
      height={MARGIN + height + 8}
      role="img"
      aria-label={`K-map with ${groups.length} groups`}
    >
      <clipPath id={clipId}>
        <rect x={MARGIN - 5} y={MARGIN - 5} width={width + 10} height={height + 10} />
      </clipPath>
      <text className="kmap-names" x={MARGIN + width / 2} y={13}>
        {nameList(names.slice(layout.rowBits))}
      </text>
      <text className="kmap-names" x={-(MARGIN + height / 2)} y={13} transform="rotate(-90)">
        {nameList(names.slice(0, layout.rowBits))}
      </text>
      {layout.columnCodes.map((code, column) => (
        <text key={code} className="kmap-code" x={MARGIN + (column + 0.5) * CELL} y={MARGIN - 10}>
          {rowToImplicant(code, layout.columnBits)}
        </text>
      ))}
      {layout.rowCodes.map((code, row) => (
        <text key={code} className="kmap-code" x={MARGIN - 16} y={MARGIN + (row + 0.5) * CELL + 5}>
          {rowToImplicant(code, layout.rowBits)}
        </text>
      ))}
      {cells.flatMap((line, row) =>
        line.map((tableRow, column) => (
          <g key={tableRow} transform={`translate(${MARGIN + column * CELL} ${MARGIN + row * CELL})`}>
            <rect
              className={tableRow === currentRow ? "kmap-cell current" : "kmap-cell"}
              width={CELL}
              height={CELL}
            />
            <text className="kmap-row-number" x={CELL - 4} y={CELL - 5}>
              {tableRow}
            </text>
            <text className="kmap-value" x={CELL / 2} y={CELL / 2 + 6}>
              {outputs[tableRow]}
            </text>
          </g>
        )),
      )}
      <g clipPath={`url(#${clipId})`}>
        {groups.flatMap((group, i) => {
          const pieces = groupRectangles(group, layout);
          return pieces.map((piece, j) => (
            <GroupPiece
              key={`${group} ${j}`}
              piece={piece}
              inset={3 + (i % 4) * 3}
              color={groupColor(i)}
              wrapsRows={pieces.some((other) => other.row !== piece.row)}
              wrapsColumns={pieces.some((other) => other.column !== piece.column)}
              size={size}
            />
          ));
        })}
      </g>
    </svg>
  );
}
