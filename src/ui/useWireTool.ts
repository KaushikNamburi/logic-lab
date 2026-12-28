import { useReactFlow } from "@xyflow/react";
import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { canConnect, inputPins, outputPins, pinKey } from "../engine/circuit";
import type { Circuit, PinRef, Wire } from "../engine/types";
import { projectStore } from "../store/instance";
import {
  branchCorners,
  closestSpot,
  drawPath,
  finishAtPin,
  finishAtWire,
  routeWire,
  simplify,
  snapPoint,
} from "../wiring/wirePath";
import type { Point, WireSpot } from "../wiring/wirePath";

const PIN_REACH = 12;
const WIRE_REACH = 7;

/** The wire being drawn: where it started, and every corner clicked so far. */
type Drawing = { pin: PinRef; isOutput: boolean; clicks: Point[] };

/** What the mouse is over. */
type Target =
  | { kind: "empty"; point: Point }
  | { kind: "pin"; pin: PinRef; point: Point }
  | { kind: "wire"; wire: Wire; path: Point[]; spot: WireSpot }
  | { kind: "blocked"; reason: string };

type Scene = {
  circuit: Circuit;
  pinPoint: (pin: PinRef) => Point | null;
  paths: ReadonlyMap<string, Point[]>;
};

const HELP = "Click to add a corner. Click a pin or a wire to finish. Esc cancels.";
const HELP_OUTPUT = "Click to add a corner. Click an input pin to finish. Esc cancels.";

/** Click a pin, click corners, then click another pin or a wire. */
export function useWireTool({ circuit, pinPoint, paths }: Scene) {
  const { screenToFlowPosition } = useReactFlow();
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [mouse, setMouse] = useState<Point>({ x: 0, y: 0 });

  // If undo removes the gate we started from, there is nothing left to draw.
  const start = drawing && pinPoint(drawing.pin);
  const isDrawing = start !== null;

  useEffect(() => {
    if (!isDrawing) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawing(null);
      if (event.key === "Backspace") {
        // Removes the last corner, or stops when there are none left.
        setDrawing((old) => (old?.clicks.length ? { ...old, clicks: old.clicks.slice(0, -1) } : null));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDrawing]);

  function pinNear(point: Point): { pin: PinRef; isOutput: boolean; point: Point } | null {
    for (const { id, kind } of circuit.components) {
      for (const name of [...inputPins(kind), ...outputPins(kind)]) {
        const pin = { componentId: id, pin: name };
        const at = pinPoint(pin);
        if (at && Math.hypot(at.x - point.x, at.y - point.y) <= PIN_REACH) {
          return { pin, isOutput: outputPins(kind).includes(name), point: at };
        }
      }
    }
    return null;
  }

  function wireNear(point: Point): { wire: Wire; path: Point[]; spot: WireSpot } | null {
    let best: { wire: Wire; path: Point[]; spot: WireSpot } | null = null;
    for (const wire of circuit.wires) {
      const path = paths.get(wire.id);
      const spot = path && closestSpot(path, point);
      if (!spot || spot.distance > WIRE_REACH) continue;
      if (!best || spot.distance < best.spot.distance) best = { wire, path, spot };
    }
    return best;
  }

  function findTarget(from: Drawing, point: Point): Target {
    const near = pinNear(point);
    if (near) {
      if (pinKey(near.pin) === pinKey(from.pin)) {
        return { kind: "blocked", reason: from.isOutput ? HELP_OUTPUT : HELP };
      }
      const fits = from.isOutput
        ? canConnect(circuit, from.pin, near.pin)
        : canConnect(circuit, near.pin, from.pin);
      if (fits) return { kind: "pin", pin: near.pin, point: near.point };
      return { kind: "blocked", reason: "Join an output pin to an input pin." };
    }
    const joined = wireNear(point);
    if (joined && from.isOutput) {
      return {
        kind: "blocked",
        reason: "That wire already has an output driving it. To branch off it, start from an input pin.",
      };
    }
    if (joined) return { kind: "wire", ...joined };
    return { kind: "empty", point: snapPoint(point) };
  }

  /** The line to show, or save, if the wire ended at this target. */
  function pathTo(from: Point, { clicks, isOutput }: Drawing, target: Target): Point[] {
    const path = drawPath(from, clicks);
    switch (target.kind) {
      case "empty":
        return drawPath(from, [...clicks, target.point]);
      case "blocked":
        return drawPath(from, [...clicks, snapPoint(mouse)]);
      case "wire":
        return simplify(finishAtWire(path, target.path, target.spot));
      case "pin":
        if (clicks.length > 0) return simplify(finishAtPin(path, target.point));
        return isOutput ? routeWire(from, target.point, []) : routeWire(target.point, from, []);
    }
  }

  function finish(from: Point, current: Drawing, target: Target) {
    const { connect } = projectStore.getState();
    const path = pathTo(from, current, target);
    if (target.kind === "pin") {
      // Without clicks the wire routes itself, and keeps doing so when gates move.
      const middle = current.clicks.length > 0 ? path.slice(1, -1) : [];
      if (current.isOutput) connect(current.pin, target.pin, middle);
      else connect(target.pin, current.pin, middle.toReversed());
    }
    if (target.kind === "wire") {
      const corners = branchCorners(target.path, target.spot, path);
      connect(target.wire.from, current.pin, corners.branch, { [target.wire.id]: corners.joined });
    }
    setDrawing(null);
  }

  const toPoint = (event: MouseEvent) =>
    screenToFlowPosition({ x: event.clientX, y: event.clientY }, { snapToGrid: false });

  function onClickCapture(event: MouseEvent) {
    if (!(event.target instanceof Element) || event.target.closest(".react-flow__controls")) return;
    const point = toPoint(event);
    setMouse(point); // a tap on a touchscreen comes without any mouse movement

    if (!drawing || !start) {
      const near = event.target.closest(".react-flow__handle") && pinNear(point);
      if (!near) return;
      event.stopPropagation();
      setDrawing({ pin: near.pin, isOutput: near.isOutput, clicks: [] });
      return;
    }

    // While drawing, a click only ever means "corner" or "finish".
    event.stopPropagation();
    const target = findTarget(drawing, point);
    if (target.kind === "pin" || target.kind === "wire") finish(start, drawing, target);
    if (target.kind === "empty" && !event.target.closest(".react-flow__node")) {
      setDrawing({ ...drawing, clicks: [...drawing.clicks, target.point] });
    }
  }

  const target = drawing && start ? findTarget(drawing, mouse) : null;
  return {
    drawing: start ? drawing : null,
    preview: drawing && start && target ? pathTo(start, drawing, target) : null,
    junction: target?.kind === "wire" ? target.spot.point : null,
    hint: target?.kind === "blocked" ? target.reason : drawing?.isOutput ? HELP_OUTPUT : HELP,
    handlers: {
      onClickCapture,
      onMouseMove: (event: MouseEvent) => {
        if (isDrawing) setMouse(toPoint(event));
      },
      onContextMenu: (event: MouseEvent) => {
        if (!isDrawing) return;
        event.preventDefault();
        setDrawing(null);
      },
    },
  };
}
