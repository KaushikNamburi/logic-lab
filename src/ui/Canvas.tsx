import { Background, Controls, ReactFlow, ViewportPortal, useReactFlow } from "@xyflow/react";
import type { OnEdgesChange, OnNodesChange } from "@xyflow/react";
import { use, useEffect, useMemo, useState } from "react";
import type { DragEvent } from "react";
import { COMPONENT_KINDS, findComponent, pinKey } from "../engine/circuit";
import type { Circuit, PinRef } from "../engine/types";
import type { Layout } from "../io/projectFile";
import { projectStore, useProject } from "../store/instance";
import { moveCorners } from "../wiring/moveCorners";
import { GRID, findJunctions, pinOffset, routeWire } from "../wiring/wirePath";
import type { Point } from "../wiring/wirePath";
import { LiveValuesContext, signalClass } from "./liveValues";
import { nodeTypes } from "./nodes";
import type { CircuitNode } from "./nodes";
import { DRAG_TYPE } from "./Palette";
import { placeAt } from "./placement";
import { WireOverlay, edgeTypes } from "./WireEdge";
import type { WireEdgeType } from "./WireEdge";
import { useWireTool } from "./useWireTool";

/** Builds React Flow's nodes, keeping what it already knew about each one. */
function toNodes(circuit: Circuit, layout: Layout, old: CircuitNode[]): CircuitNode[] {
  const oldById = new Map(old.map((node) => [node.id, node]));
  return circuit.components.map((component) => ({
    ...oldById.get(component.id),
    id: component.id,
    type: "circuit",
    position: layout[component.id] ?? { x: 0, y: 0 },
    data: { component },
  }));
}

export function Canvas() {
  const circuit = useProject((state) => state.circuit);
  const layout = useProject((state) => state.layout);
  const corners = useProject((state) => state.corners);
  const { pins } = use(LiveValuesContext);
  const { screenToFlowPosition } = useReactFlow();

  // React Flow needs its own copy of the nodes, to hold things the project
  // doesn't care about: selection, measured sizes, and positions mid-drag.
  const [nodes, setNodes] = useState(() => toNodes(circuit, layout, []));
  useEffect(() => setNodes((old) => toNodes(circuit, layout, old)), [circuit, layout]);

  // Zoom to fit a circuit that was already here, but don't jump on the first part.
  const [startedWithParts] = useState(nodes.length > 0);

  // Wires follow the gates during a drag, so they use the live node positions.
  const wiring = useMemo(() => {
    const live = {
      ...layout,
      ...Object.fromEntries(nodes.map((node) => [node.id, node.position])),
    };
    const pinPoint = (pin: PinRef): Point | null => {
      const position = live[pin.componentId];
      const component = findComponent(circuit, pin.componentId);
      if (!position || !component) return null;
      const offset = pinOffset(component.kind, pin.pin);
      return { x: position.x + offset.x, y: position.y + offset.y };
    };
    const liveCorners = moveCorners(circuit, corners, layout, live);
    const paths = new Map<string, Point[]>();
    for (const wire of circuit.wires) {
      const from = pinPoint(wire.from);
      const to = pinPoint(wire.to);
      if (from && to) paths.set(wire.id, routeWire(from, to, liveCorners[wire.id] ?? []));
    }
    return { circuit, pinPoint, paths };
  }, [circuit, layout, corners, nodes]);

  // Wires join only when they carry the same output, so crossing wires that
  // have nothing to do with each other never get a dot.
  const junctions = useMemo(() => {
    const byOutput = Map.groupBy(circuit.wires, (wire) => pinKey(wire.from));
    return [...byOutput].flatMap(([output, wires]) =>
      findJunctions(wires.map((wire) => wiring.paths.get(wire.id) ?? [])).map((point) => ({
        point,
        signal: pins.get(output) ?? "X",
      })),
    );
  }, [circuit.wires, wiring, pins]);

  const wireTool = useWireTool(wiring);
  const { drawing } = wireTool;

  const [selectedWires, setSelectedWires] = useState<ReadonlySet<string>>(new Set());
  const edges = useMemo(
    () =>
      circuit.wires.map((wire): WireEdgeType => ({
        id: wire.id,
        type: "wire",
        source: wire.from.componentId,
        sourceHandle: wire.from.pin,
        target: wire.to.componentId,
        targetHandle: wire.to.pin,
        selected: selectedWires.has(wire.id),
        className: signalClass(pins.get(pinKey(wire.from)) ?? "X"),
        data: { path: wiring.paths.get(wire.id) ?? [] },
      })),
    [circuit.wires, pins, selectedWires, wiring],
  );

  const onNodesChange: OnNodesChange<CircuitNode> = (changes) => {
    setNodes((old) => changes.applyTo(old));

    // Only a finished move is saved, so one drag is one undo step.
    const finished = changes
      .getByType("position")
      .flatMap((change) => (change.position && !change.dragging ? [[change.id, change.position]] : []));
    if (finished.length > 0) projectStore.getState().move(Object.fromEntries(finished));
  };

  const onEdgesChange: OnEdgesChange<WireEdgeType> = (changes) => {
    const selections = changes.getByType("select");
    if (selections.length === 0) return;
    setSelectedWires((old) => {
      const next = new Set(old);
      for (const { id, selected } of selections) {
        if (selected) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  function onDrop(event: DragEvent) {
    const kind = COMPONENT_KINDS.find((known) => known === event.dataTransfer.getData(DRAG_TYPE));
    if (!kind) return;
    event.preventDefault();
    placeAt(kind, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  }

  return (
    <main
      className={!drawing ? "canvas" : `canvas wiring ${drawing.isOutput ? "to-inputs" : "to-outputs"}`}
      {...wireTool.handlers}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault();
      }}
      onDrop={onDrop}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesConnectable={false}
        connectOnClick={false}
        nodesDraggable={!drawing}
        elementsSelectable={!drawing}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onDelete={(deleted) =>
          projectStore.getState().remove(
            deleted.nodes.map((node) => node.id),
            deleted.edges.map((edge) => edge.id),
          )
        }
        deleteKeyCode={drawing ? null : ["Delete", "Backspace"]}
        snapToGrid
        snapGrid={[GRID, GRID]}
        fitView={startedWithParts}
        fitViewOptions={{ maxZoom: 1.25 }}
        forceColorMode="light"
      >
        <Background gap={20} />
        <Controls showInteractive={false} />
        <ViewportPortal>
          <WireOverlay
            junctions={junctions}
            preview={wireTool.preview}
            previewJunction={wireTool.junction}
          />
        </ViewportPortal>
      </ReactFlow>
      {drawing && (
        <p className="wire-hint" role="status">
          {wireTool.hint}
        </p>
      )}
      {circuit.components.length === 0 && (
        <p className="empty-hint">
          Click a part to add it, or drag it here. Then click a pin to start a wire.
        </p>
      )}
    </main>
  );
}
