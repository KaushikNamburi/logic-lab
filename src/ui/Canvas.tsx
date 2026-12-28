import { Background, Controls, ReactFlow, useReactFlow } from "@xyflow/react";
import type { Connection, Edge, OnEdgesChange, OnNodesChange } from "@xyflow/react";
import { use, useEffect, useMemo, useState } from "react";
import type { DragEvent } from "react";
import { COMPONENT_KINDS, canConnect, pinKey } from "../engine/circuit";
import type { Circuit, PinRef } from "../engine/types";
import type { Layout } from "../io/projectFile";
import { projectStore, useProject } from "../store/instance";
import { LiveValuesContext, signalClass } from "./liveValues";
import { nodeTypes } from "./nodes";
import type { CircuitNode } from "./nodes";
import { DRAG_TYPE } from "./Palette";
import { placeAt } from "./placement";

/** React Flow's description of a new wire, turned into our two pins. */
function toPins(connection: Connection | Edge): { from: PinRef; to: PinRef } {
  return {
    from: { componentId: connection.source, pin: connection.sourceHandle ?? "" },
    to: { componentId: connection.target, pin: connection.targetHandle ?? "" },
  };
}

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
  const { pins } = use(LiveValuesContext);
  const { screenToFlowPosition } = useReactFlow();

  // React Flow needs its own copy of the nodes, to hold things the project
  // doesn't care about: selection, measured sizes, and positions mid-drag.
  const [nodes, setNodes] = useState(() => toNodes(circuit, layout, []));
  useEffect(() => setNodes((old) => toNodes(circuit, layout, old)), [circuit, layout]);

  // Zoom to fit a circuit that was already here, but don't jump on the first part.
  const [startedWithParts] = useState(nodes.length > 0);

  const [selectedWires, setSelectedWires] = useState<ReadonlySet<string>>(new Set());
  const edges = useMemo(
    () =>
      circuit.wires.map((wire): Edge => ({
        id: wire.id,
        type: "smoothstep",
        source: wire.from.componentId,
        sourceHandle: wire.from.pin,
        target: wire.to.componentId,
        targetHandle: wire.to.pin,
        selected: selectedWires.has(wire.id),
        className: signalClass(pins.get(pinKey(wire.from)) ?? "X"),
      })),
    [circuit.wires, pins, selectedWires],
  );

  const onNodesChange: OnNodesChange<CircuitNode> = (changes) => {
    setNodes((old) => changes.applyTo(old));

    // Only a finished move is saved, so one drag is one undo step.
    const finished = changes
      .getByType("position")
      .flatMap((change) => (change.position && !change.dragging ? [[change.id, change.position]] : []));
    if (finished.length > 0) projectStore.getState().move(Object.fromEntries(finished));
  };

  const onEdgesChange: OnEdgesChange = (changes) => {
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
      className="canvas"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault();
      }}
      onDrop={onDrop}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={(connection) => {
          const { from, to } = toPins(connection);
          projectStore.getState().connect(from, to);
        }}
        isValidConnection={(connection) => {
          const { from, to } = toPins(connection);
          return canConnect(circuit, from, to);
        }}
        onDelete={(deleted) =>
          projectStore.getState().remove(
            deleted.nodes.map((node) => node.id),
            deleted.edges.map((edge) => edge.id),
          )
        }
        deleteKeyCode={["Delete", "Backspace"]}
        snapToGrid
        snapGrid={[10, 10]}
        fitView={startedWithParts}
        fitViewOptions={{ maxZoom: 1.25 }}
        forceColorMode="light"
      >
        <Background gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
      {circuit.components.length === 0 && (
        <p className="empty-hint">
          Click a part to add it, or drag it here. Then drag from one pin to another to add a wire.
        </p>
      )}
    </main>
  );
}
