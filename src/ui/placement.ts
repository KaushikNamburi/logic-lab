import type { ComponentKind } from "../engine/types";
import { projectStore } from "../store/instance";
import { GATE_HEIGHT, GATE_WIDTH } from "./GateSymbol";

const TERMINAL_WIDTH = 110; // matches .node-terminal in styles.css

const GRID = 10;
const snap = (value: number) => Math.round(value / GRID) * GRID;

/** Adds a component centred on a point, moving down if one is already there. */
export function placeAt(kind: ComponentKind, center: { x: number; y: number }): void {
  const { add, layout } = projectStore.getState();
  const width = kind === "INPUT" || kind === "OUTPUT" ? TERMINAL_WIDTH : GATE_WIDTH;
  const x = snap(center.x - width / 2);
  let y = snap(center.y - GATE_HEIGHT / 2);
  const isTaken = () =>
    Object.values(layout).some(
      (other) => Math.abs(other.x - x) < TERMINAL_WIDTH && Math.abs(other.y - y) < GATE_HEIGHT + GRID,
    );
  while (isTaken()) y += GATE_HEIGHT + 2 * GRID;
  add(kind, { x, y });
}
