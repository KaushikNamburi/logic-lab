import { inputPins, pinKey } from "./circuit";
import { evaluateCircuit, findLoops } from "./evaluate";
import type { Circuit, PinRef, Signal } from "./types";

export const MAX_TABLE_INPUTS = 12;

/**
 * The outputs are listed in row order. Row 5 of a 3-input table is the inputs
 * 1, 0, 1, because 5 is 101 in binary. The first input is the leftmost bit.
 */
export type TruthTable = { inputIds: string[]; outputs: Signal[] };

export type TruthTableResult =
  | { ok: true; table: TruthTable }
  | { ok: false; inputCount: number };

/** Turns a row number into input bits: rowToBits(5, 4) is [0, 1, 0, 1]. */
export function rowToBits(row: number, bitCount: number): (0 | 1)[] {
  const bits: (0 | 1)[] = [];
  for (let position = bitCount - 1; position >= 0; position--) {
    bits.push((row >> position) & 1 ? 1 : 0);
  }
  return bits;
}

/** Only the parts of the circuit that can affect one output. */
export function circuitFeeding(circuit: Circuit, outputId: string): Circuit {
  const wiresTo = Map.groupBy(circuit.wires, (wire) => wire.to.componentId);
  const keep = new Set([outputId]);
  // Adding to a Set while looping over it also visits the new items.
  for (const id of keep) {
    for (const wire of wiresTo.get(id) ?? []) keep.add(wire.from.componentId);
  }
  return {
    components: circuit.components.filter((component) => keep.has(component.id)),
    wires: circuit.wires.filter((wire) => keep.has(wire.to.componentId)),
  };
}

export function truthTable(circuit: Circuit, outputId: string): TruthTableResult {
  const part = circuitFeeding(circuit, outputId);
  const inputIds = part.components.filter((c) => c.kind === "INPUT").map((c) => c.id);
  if (inputIds.length > MAX_TABLE_INPUTS) return { ok: false, inputCount: inputIds.length };

  const outputKey = pinKey({ componentId: outputId, pin: "in0" });
  const outputs: Signal[] = [];
  for (let row = 0; row < 2 ** inputIds.length; row++) {
    const bits = rowToBits(row, inputIds.length);
    const inputs = Object.fromEntries(inputIds.map((id, i) => [id, bits[i] ?? 0]));
    outputs.push(evaluateCircuit(part, inputs).get(outputKey) ?? "X");
  }
  return { ok: true, table: { inputIds, outputs } };
}

/** The possible reasons an output reads X. */
export type UnknownCauses = { unconnected: PinRef[]; loop: string[] };

export function findUnknownCauses(circuit: Circuit, outputId: string): UnknownCauses {
  const part = circuitFeeding(circuit, outputId);
  const connected = new Set(part.wires.map((wire) => pinKey(wire.to)));
  const unconnected = part.components
    .flatMap((c) => inputPins(c.kind).map((pin) => ({ componentId: c.id, pin })))
    .filter((pin) => !connected.has(pinKey(pin)));
  return { unconnected, loop: [...findLoops(part)] };
}
