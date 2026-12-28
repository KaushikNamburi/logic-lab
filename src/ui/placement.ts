import type { ComponentKind } from "../engine/types";
import { projectStore } from "../store/instance";
import { GATE_HEIGHT, GRID, TERMINAL_WIDTH, componentWidth, snapPoint } from "../wiring/wirePath";

/** Adds a component centred on a point, moving down if one is already there. */
export function placeAt(kind: ComponentKind, center: { x: number; y: number }): void {
  const { add, layout } = projectStore.getState();
  const corner = { x: center.x - componentWidth(kind) / 2, y: center.y - GATE_HEIGHT / 2 };
  const { x, y: firstY } = snapPoint(corner);
  let y = firstY;
  const isTaken = () =>
    Object.values(layout).some(
      (other) => Math.abs(other.x - x) < TERMINAL_WIDTH && Math.abs(other.y - y) < GATE_HEIGHT + GRID,
    );
  while (isTaken()) y += GATE_HEIGHT + 2 * GRID;
  add(kind, { x, y });
}
