import type { Circuit } from "../engine/types";
import type { Corners, Layout } from "../io/projectFile";

/**
 * Moves corners along with the gates. When both ends of a wire move by the same
 * amount, such as when dragging a whole selection, its corners go with them.
 * Otherwise they stay put and the wire stretches.
 */
export function moveCorners(circuit: Circuit, corners: Corners, before: Layout, after: Layout): Corners {
  const shift = (id: string) => ({
    x: (after[id]?.x ?? 0) - (before[id]?.x ?? 0),
    y: (after[id]?.y ?? 0) - (before[id]?.y ?? 0),
  });
  const result = { ...corners };
  for (const wire of circuit.wires) {
    const own = corners[wire.id];
    const from = shift(wire.from.componentId);
    const to = shift(wire.to.componentId);
    if (!own || from.x !== to.x || from.y !== to.y || (from.x === 0 && from.y === 0)) continue;
    result[wire.id] = own.map(({ x, y }) => ({ x: x + from.x, y: y + from.y }));
  }
  return result;
}
