import type { Circuit, Component, ComponentKind, PinRef, Wire } from "./types";

// Every function here returns a new circuit and leaves the old one alone.
// That is what makes undo easy: the old circuit is still there to go back to.

export const EMPTY_CIRCUIT: Circuit = { components: [], wires: [] };

export const COMPONENT_KINDS: readonly ComponentKind[] = [
  "INPUT",
  "OUTPUT",
  "AND",
  "OR",
  "NOT",
  "NAND",
  "NOR",
  "XOR",
  "XNOR",
];

export function inputPins(kind: ComponentKind): readonly string[] {
  if (kind === "INPUT") return [];
  if (kind === "OUTPUT" || kind === "NOT") return ["in0"];
  return ["in0", "in1"];
}

export function outputPins(kind: ComponentKind): readonly string[] {
  return kind === "OUTPUT" ? [] : ["out"];
}

/** One string per pin, so pins can be used as Map keys. */
export function pinKey(pin: PinRef): string {
  return `${pin.componentId}:${pin.pin}`;
}

export function findComponent(circuit: Circuit, id: string): Component | undefined {
  return circuit.components.find((component) => component.id === id);
}

export function addComponent(circuit: Circuit, component: Component): Circuit {
  return { ...circuit, components: [...circuit.components, component] };
}

/** A wire must run from a real output pin to a real input pin. */
export function canConnect(circuit: Circuit, from: PinRef, to: PinRef): boolean {
  const source = findComponent(circuit, from.componentId);
  const target = findComponent(circuit, to.componentId);
  if (!source || !target) return false;
  return outputPins(source.kind).includes(from.pin) && inputPins(target.kind).includes(to.pin);
}

/** Adds a wire. An input pin holds one wire, so a new one replaces the old. */
export function connect(circuit: Circuit, wire: Wire): Circuit {
  if (!canConnect(circuit, wire.from, wire.to)) return circuit;
  const existing = circuit.wires.find((other) => pinKey(other.to) === pinKey(wire.to));
  if (existing && pinKey(existing.from) === pinKey(wire.from)) return circuit;
  return { ...circuit, wires: [...circuit.wires.filter((other) => other !== existing), wire] };
}

/** Removes components and wires, plus any wire left with a missing end. */
export function removeItems(
  circuit: Circuit,
  componentIds: ReadonlySet<string>,
  wireIds: ReadonlySet<string>,
): Circuit {
  return {
    components: circuit.components.filter((component) => !componentIds.has(component.id)),
    wires: circuit.wires.filter(
      (wire) =>
        !wireIds.has(wire.id) &&
        !componentIds.has(wire.from.componentId) &&
        !componentIds.has(wire.to.componentId),
    ),
  };
}

const LABEL_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,7}$/;

/** Explains what is wrong with a new label, or returns null if it is fine. */
export function labelProblem(circuit: Circuit, id: string, label: string): string | null {
  if (!LABEL_PATTERN.test(label)) {
    return "Names start with a letter and use up to 8 letters, digits or underscores.";
  }
  if (circuit.components.some((other) => other.id !== id && other.label === label)) {
    return `The name ${label} is already used.`;
  }
  return null;
}

export function renameComponent(circuit: Circuit, id: string, label: string): Circuit {
  return {
    ...circuit,
    components: circuit.components.map((component) =>
      component.id === id ? { ...component, label } : component,
    ),
  };
}

/** Inputs get A, B, C...; outputs get Y, Y2, Y3... Gates have no name. */
export function nextLabel(circuit: Circuit, kind: ComponentKind): string {
  if (kind !== "INPUT" && kind !== "OUTPUT") return "";
  const used = new Set(circuit.components.map((component) => component.label));
  // X is skipped because it already means "unknown", and Y is for outputs.
  const letters = kind === "INPUT" ? [..."ABCDEFGHIJKLMNOPQRSTUVWZ"] : ["Y"];
  for (let round = 1; ; round++) {
    for (const letter of letters) {
      const label = round === 1 ? letter : `${letter}${round}`;
      if (!used.has(label)) return label;
    }
  }
}
