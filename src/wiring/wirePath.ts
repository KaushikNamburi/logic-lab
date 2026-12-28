import { inputPins } from "../engine/circuit";
import type { ComponentKind } from "../engine/types";

// Pure geometry for wires: no React and no store, so it is easy to test.
// A path is a list of points joined by horizontal and vertical lines.

export type Point = { x: number; y: number };

export const GRID = 10;
export const GATE_WIDTH = 70;
export const GATE_HEIGHT = 40;
export const TERMINAL_WIDTH = 110;

/** How far a wire runs straight out of a pin before it may turn back. */
const STUB = 20;

const snap = (value: number) => Math.round(value / GRID) * GRID;
export const snapPoint = ({ x, y }: Point): Point => ({ x: snap(x), y: snap(y) });
export const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function componentWidth(kind: ComponentKind): number {
  return kind === "INPUT" || kind === "OUTPUT" ? TERMINAL_WIDTH : GATE_WIDTH;
}

/** Where a pin is, measured from the top left of its component. */
export function pinOffset(kind: ComponentKind, pin: string): Point {
  const inputs = inputPins(kind);
  const index = inputs.indexOf(pin);
  if (index === -1) return { x: componentWidth(kind), y: 20 };
  return { x: 0, y: inputs.length === 1 ? 20 : 10 + index * 20 };
}

/** Drops repeated points, and points in the middle of a straight line. */
export function simplify(points: readonly Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const last = result.at(-1);
    if (last && samePoint(last, point)) continue;
    const before = result.at(-2);
    const straight =
      before &&
      last &&
      ((before.x === last.x && last.x === point.x) || (before.y === last.y && last.y === point.y));
    if (straight) result.pop();
    result.push(point);
  }
  return result;
}

/** A path for a wire with no corners of its own. */
function autoRoute(source: Point, target: Point): Point[] {
  if (target.x - source.x >= STUB) {
    const middle = snap((source.x + target.x) / 2);
    return [source, { x: middle, y: source.y }, { x: middle, y: target.y }, target];
  }
  // The target is behind the source, so go around instead of through the gates.
  const right = source.x + STUB;
  const left = target.x - STUB;
  const isLevel = Math.abs(source.y - target.y) < 2 * GATE_HEIGHT;
  const y = isLevel ? Math.max(source.y, target.y) + GATE_HEIGHT : snap((source.y + target.y) / 2);
  return [
    source,
    { x: right, y: source.y },
    { x: right, y },
    { x: left, y },
    { x: left, y: target.y },
    target,
  ];
}

/**
 * The full path of a wire. Corners stay where they were put, so if a gate has
 * moved, an extra bend is added to reach it.
 */
export function routeWire(source: Point, target: Point, corners: readonly Point[]): Point[] {
  if (corners.length === 0) return simplify(autoRoute(source, target));
  const path = [source];
  let last = source;
  for (const corner of corners) {
    path.push({ x: corner.x, y: last.y }, corner);
    last = corner;
  }
  path.push({ x: last.x, y: target.y }, target);
  return simplify(path);
}

/**
 * Extends a path being drawn. It turns at each clicked point: if the wire
 * arrived sideways it leaves up or down, and the other way round.
 */
function extend(path: Point[], to: Point): Point[] {
  const last = path.at(-1);
  if (!last) return [to];
  if (last.x === to.x || last.y === to.y) return [...path, to];
  const before = path.at(-2);
  const arrivedSideways = before !== undefined && before.y === last.y;
  const bend = arrivedSideways ? { x: last.x, y: to.y } : { x: to.x, y: last.y };
  return [...path, bend, to];
}

/** The path so far: the pin it started from, then each click. */
export function drawPath(start: Point, clicks: readonly Point[]): Point[] {
  return clicks.reduce(extend, [start]);
}

/** Finishes a drawn path at a pin, entering it sideways where possible. */
export function finishAtPin(path: Point[], pin: Point): Point[] {
  const last = path.at(-1);
  if (!last) return [pin];
  const before = path.at(-2);
  const arrivedSideways = before !== undefined && before.y === last.y;
  if (last.y === pin.y || arrivedSideways) return extend(path, pin);
  const middle = snap((last.x + pin.x) / 2);
  return [...path, { x: middle, y: last.y }, { x: middle, y: pin.y }, pin];
}

/** A spot on a wire. `segment` 0 is the line from the first point to the second. */
export type WireSpot = { point: Point; segment: number; distance: number };

/** The grid point on a path that is closest to the mouse. */
export function closestSpot(path: readonly Point[], mouse: Point): WireSpot | null {
  let best: WireSpot | null = null;
  const clamp = (value: number, a: number, b: number) =>
    Math.min(Math.max(value, Math.min(a, b)), Math.max(a, b));
  for (let segment = 0; segment + 1 < path.length; segment++) {
    const a = path[segment];
    const b = path[segment + 1];
    if (!a || !b) continue;
    const point = { x: clamp(snap(mouse.x), a.x, b.x), y: clamp(snap(mouse.y), a.y, b.y) };
    // Measured to the line itself, not to the grid point.
    const distance = Math.hypot(
      mouse.x - clamp(mouse.x, a.x, b.x),
      mouse.y - clamp(mouse.y, a.y, b.y),
    );
    if (!best || distance < best.distance) best = { point, segment, distance };
  }
  return best;
}

/** Finishes a drawn path on another wire, meeting it at a right angle. */
export function finishAtWire(path: Point[], wire: readonly Point[], spot: WireSpot): Point[] {
  const last = path.at(-1);
  const { point, segment } = spot;
  if (!last) return [point];
  const wireIsLevel = wire[segment]?.y === wire[segment + 1]?.y;
  const bend = wireIsLevel ? { x: point.x, y: last.y } : { x: last.x, y: point.y };
  return [...path, bend, point];
}

/**
 * Corners for a wire that branches off another. `drawn` runs from the new
 * wire's input pin to the junction.
 *
 * The branch really starts at the same output as the wire it joins, so it
 * retraces that wire as far as the junction. The joined wire gets its corners
 * fixed too, so that both keep sharing that stretch when gates move.
 */
export function branchCorners(
  joined: readonly Point[],
  spot: WireSpot,
  drawn: readonly Point[],
): { branch: Point[]; joined: Point[] } {
  const shared = [...joined.slice(1, spot.segment + 1), spot.point];
  return {
    branch: [...shared, ...drawn.slice(1, -1).toReversed()],
    joined: [...shared, ...joined.slice(spot.segment + 1, -1)],
  };
}

/**
 * Where two paths from the same pin split up, or null if they never share a
 * line. That is where a junction dot goes.
 */
export function splitPoint(a: readonly Point[], b: readonly Point[]): Point | null {
  for (let i = 1; ; i++) {
    const from = a[i - 1];
    const endA = a[i];
    const endB = b[i];
    if (!from || !endA || !endB) return null;
    if (samePoint(endA, endB)) continue;

    const lengthA = Math.abs(endA.x - from.x) + Math.abs(endA.y - from.y);
    const lengthB = Math.abs(endB.x - from.x) + Math.abs(endB.y - from.y);
    const sameDirection =
      Math.sign(endA.x - from.x) === Math.sign(endB.x - from.x) &&
      Math.sign(endA.y - from.y) === Math.sign(endB.y - from.y);
    if (sameDirection) return lengthA < lengthB ? endA : endB;
    return i === 1 ? null : from; // splitting at the pin needs no dot
  }
}

/** Every junction among wires that leave the same output pin. */
export function findJunctions(paths: readonly Point[][]): Point[] {
  const junctions = new Map<string, Point>();
  paths.forEach((a, i) => {
    for (const b of paths.slice(i + 1)) {
      const point = splitPoint(a, b);
      if (point) junctions.set(`${point.x},${point.y}`, point);
    }
  });
  return [...junctions.values()];
}

export function toSvgPath(points: readonly Point[]): string {
  return points.map(({ x, y }, i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join("");
}
