import { Handle, Position } from "@xyflow/react";
import type { Node, NodeProps } from "@xyflow/react";
import { use, useState } from "react";
import { inputPins, outputPins } from "../engine/circuit";
import type { Component } from "../engine/types";
import { projectStore, showMessage } from "../store/instance";
import { pinOffset } from "../wiring/wirePath";
import { GateSymbol } from "./GateSymbol";
import { LiveValuesContext, signalClass, usePinValue } from "./liveValues";

export type CircuitNode = Node<{ component: Component }, "circuit">;

/** The dots wires attach to. Their ids match the pin names in the engine. */
function Pins({ component }: { component: Component }) {
  const inputs = inputPins(component.kind);
  const name = component.label || component.kind;
  const inputNames = inputs.length === 1 ? ["input"] : ["first input", "second input"];
  return (
    <>
      {inputs.map((pin, i) => (
        <Handle
          key={pin}
          id={pin}
          type="target"
          position={Position.Left}
          style={{ top: pinOffset(component.kind, pin).y }}
          className="nodrag"
          title={`${name} ${inputNames[i]}`}
        />
      ))}
      {outputPins(component.kind).map((pin) => (
        <Handle key={pin} id={pin} type="source" position={Position.Right} style={{ top: pinOffset(component.kind, pin).y }} className="nodrag" title={`${name} output`} />
      ))}
    </>
  );
}

/** An editable name. Enter or clicking away saves it, and Escape cancels. */
function NameField({ component }: { component: Component }) {
  const [draft, setDraft] = useState<string | null>(null);

  function save() {
    if (draft === null) return;
    showMessage(projectStore.getState().rename(component.id, draft.trim()));
    setDraft(null);
  }

  return (
    <input
      className="name-field nodrag"
      aria-label={`Name of ${component.kind.toLowerCase()} ${component.label}`}
      value={draft ?? component.label}
      maxLength={8}
      spellCheck={false}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur(); // onBlur saves it
        if (event.key === "Escape") setDraft(null);
      }}
    />
  );
}

function InputBody({ component }: { component: Component }) {
  const value = usePinValue(`${component.id}:out`);
  return (
    <>
      <NameField component={component} />
      <button
        type="button"
        className={`value nodrag ${signalClass(value)}`}
        aria-label={`Input ${component.label}`}
        aria-pressed={value === 1}
        onClick={() => projectStore.getState().toggleInput(component.id)}
      >
        {value}
      </button>
    </>
  );
}

function OutputBody({ component }: { component: Component }) {
  const value = usePinValue(`${component.id}:in0`);
  return (
    <>
      <output className={`value ${signalClass(value)}`} aria-label={`Output ${component.label}`}>
        {value}
      </output>
      <NameField component={component} />
    </>
  );
}

function CircuitNodeView({ data: { component }, selected }: NodeProps<CircuitNode>) {
  const inLoop = use(LiveValuesContext).loops.has(component.id);
  const isGate = component.kind !== "INPUT" && component.kind !== "OUTPUT";
  const classes = ["node", isGate ? "node-gate" : "node-terminal"];
  if (selected) classes.push("selected");
  if (inLoop) classes.push("in-loop");
  return (
    <div className={classes.join(" ")}>
      {component.kind === "INPUT" && <InputBody component={component} />}
      {component.kind === "OUTPUT" && <OutputBody component={component} />}
      {component.kind !== "INPUT" && component.kind !== "OUTPUT" && (
        <>
          <GateSymbol kind={component.kind} />
          <span className="gate-name">{component.kind}</span>
        </>
      )}
      <Pins component={component} />
    </div>
  );
}

// Defined once, outside any component: React Flow needs the same object each time.
export const nodeTypes = { circuit: CircuitNodeView };
