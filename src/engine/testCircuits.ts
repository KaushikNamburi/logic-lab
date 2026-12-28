import { EMPTY_CIRCUIT, addComponent, connect } from "./circuit";
import type { Circuit, ComponentKind } from "./types";

/**
 * Builds a circuit for tests. Each part is [kind, id, ...ids that feed it].
 * The id doubles as the label for inputs and outputs.
 */
export function buildCircuit(parts: [ComponentKind, string, ...string[]][]): Circuit {
  let circuit: Circuit = EMPTY_CIRCUIT;
  for (const [kind, id] of parts) {
    const label = kind === "INPUT" || kind === "OUTPUT" ? id : "";
    circuit = addComponent(circuit, { id, kind, label });
  }
  for (const [, id, ...sources] of parts) {
    sources.forEach((source, i) => {
      circuit = connect(circuit, {
        id: `${source}-${id}-${i}`,
        from: { componentId: source, pin: "out" },
        to: { componentId: id, pin: `in${i}` },
      });
    });
  }
  return circuit;
}

export const xorCircuit = buildCircuit([
  ["INPUT", "A"],
  ["INPUT", "B"],
  ["XOR", "g1", "A", "B"],
  ["OUTPUT", "Y", "g1"],
]);

export const fullAdder = buildCircuit([
  ["INPUT", "A"],
  ["INPUT", "B"],
  ["INPUT", "Cin"],
  ["XOR", "x1", "A", "B"],
  ["XOR", "x2", "x1", "Cin"],
  ["AND", "a1", "A", "B"],
  ["AND", "a2", "x1", "Cin"],
  ["OR", "o1", "a1", "a2"],
  ["OUTPUT", "Sum", "x2"],
  ["OUTPUT", "Cout", "o1"],
]);
