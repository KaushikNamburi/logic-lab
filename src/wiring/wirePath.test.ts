import { describe, expect, test } from "vitest";
import {
  branchCorners,
  closestSpot,
  drawPath,
  findJunctions,
  finishAtPin,
  finishAtWire,
  routeWire,
  simplify,
  splitPoint,
} from "./wirePath";
import type { Point } from "./wirePath";

const p = (x: number, y: number): Point => ({ x, y });

function expectRightAngles(path: Point[]) {
  path.slice(1).forEach((point, i) => {
    const before = path[i] ?? p(NaN, NaN);
    expect(before.x === point.x || before.y === point.y).toBe(true);
  });
}

test("simplify drops repeats and points along a straight line", () => {
  expect(simplify([p(0, 0), p(0, 0), p(10, 0), p(30, 0), p(30, 20)])).toEqual([p(0, 0), p(30, 0), p(30, 20)]);
});

describe("drawing", () => {
  test("a clicked corner stays a corner", () => {
    // Out to the right, click, then the mouse moves down and further right.
    expect(drawPath(p(0, 0), [p(50, 0), p(90, 40)])).toEqual([p(0, 0), p(50, 0), p(50, 40), p(90, 40)]);
  });
  test("a wire leaves its pin sideways", () => {
    expect(drawPath(p(0, 0), [p(50, 40)])).toEqual([p(0, 0), p(50, 0), p(50, 40)]);
  });
  test("a wire enters its last pin sideways", () => {
    expect(finishAtPin(drawPath(p(0, 0), [p(50, 40)]), p(100, 80))).toEqual([
      p(0, 0), p(50, 0), p(50, 40), p(80, 40), p(80, 80), p(100, 80),
    ]);
  });
});

describe("routeWire", () => {
  test("keeps the drawn shape, from either end", () => {
    const drawn = finishAtPin(drawPath(p(0, 0), [p(50, 0), p(90, 40)]), p(200, 100));
    const corners = drawn.slice(1, -1);
    expect(routeWire(p(0, 0), p(200, 100), corners)).toEqual(simplify(drawn));
  });
  test("reaches gates that have moved, with right angles only", () => {
    const path = routeWire(p(0, 30), p(200, 170), [p(50, 0), p(50, 100)]);
    expect(path[0]).toEqual(p(0, 30));
    expect(path.at(-1)).toEqual(p(200, 170));
    expectRightAngles(path);
  });
  test("goes around when the target is behind", () => {
    const path = routeWire(p(70, 20), p(0, 30), []);
    expectRightAngles(path);
    expect(Math.max(...path.map((point) => point.y))).toBe(70);
  });
});

describe("junctions", () => {
  const trunk = [p(0, 0), p(100, 0), p(100, 100), p(200, 100)];

  test("joining a wire puts a dot where it was clicked", () => {
    const spot = closestSpot(trunk, p(103, 48));
    expect(spot).toMatchObject({ point: p(100, 50), segment: 1 });
    if (!spot) return;
    const drawn = finishAtWire(drawPath(p(200, 30), [p(150, 30)]), trunk, spot);
    const { branch, joined } = branchCorners(trunk, spot, drawn);
    const branchPath = routeWire(p(0, 0), p(200, 30), branch);
    const trunkPath = routeWire(p(0, 0), p(200, 100), joined);
    expect(trunkPath).toEqual(trunk);
    expect(findJunctions([trunkPath, branchPath])).toEqual([p(100, 50)]);

    // Moving the shared output keeps both wires together up to the junction.
    const moved = [routeWire(p(0, -40), p(200, 100), joined), routeWire(p(0, -40), p(200, 30), branch)];
    expect(findJunctions(moved)).toEqual([p(100, 50)]);
  });

  test("wires that split at the pin, or don't split, have no dot", () => {
    expect(splitPoint([p(0, 0), p(50, 0)], [p(0, 0), p(0, 50)])).toBeNull();
    expect(splitPoint(trunk, trunk)).toBeNull();
  });

  test("three wires sharing a line get one dot each time they split", () => {
    const line = (x: number) => [p(0, 0), p(x, 0), p(x, 50)];
    expect(findJunctions([line(20), line(40), line(60)])).toEqual([p(20, 0), p(40, 0)]);
  });
});
