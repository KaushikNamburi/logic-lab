import { BaseEdge } from "@xyflow/react";
import type { Edge, EdgeProps } from "@xyflow/react";
import type { Signal } from "../engine/types";
import { toSvgPath } from "../wiring/wirePath";
import type { Point } from "../wiring/wirePath";
import { signalClass } from "./liveValues";

export type WireEdgeType = Edge<{ path: Point[] }, "wire">;

function WireEdge({ data }: EdgeProps<WireEdgeType>) {
  return <BaseEdge path={toSvgPath(data?.path ?? [])} interactionWidth={14} />;
}

// Defined once, outside any component, for the same reason as nodeTypes.
export const edgeTypes = { wire: WireEdge };

export type Junction = { point: Point; signal: Signal };

/** Dots where wires join, plus the wire being drawn. */
export function WireOverlay({
  junctions,
  preview,
  previewJunction,
}: {
  junctions: Junction[];
  preview: Point[] | null;
  previewJunction: Point | null;
}) {
  return (
    <svg className="wire-overlay" aria-hidden="true">
      {junctions.map(({ point, signal }) => (
        <circle
          key={`${point.x},${point.y},${signal}`}
          className={`junction ${signalClass(signal)}`}
          cx={point.x}
          cy={point.y}
          r={5}
        />
      ))}
      {preview && <path className="wire-preview" d={toSvgPath(preview)} />}
      {previewJunction && (
        <circle className="junction preview" cx={previewJunction.x} cy={previewJunction.y} r={5} />
      )}
    </svg>
  );
}
