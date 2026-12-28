import { inputPins, outputPins, pinKey } from "./circuit";
import { evaluateGate } from "./gates";
import type { Circuit, Component, Signal } from "./types";

/** The value the user has set on each INPUT, by component id. */
export type InputValues = Readonly<Record<string, 0 | 1>>;

/** The value on every pin, looked up with pinKey(). */
export type PinValues = ReadonlyMap<string, Signal>;

/**
 * Works out the value on every pin.
 *
 * Every pin starts at X. Whenever an output changes, its value is copied along
 * its wires and the components it feeds are checked again. A value can only go
 * from X to 0 or 1, never back, so this always finishes, even with a loop.
 */
export function evaluateCircuit(circuit: Circuit, inputs: InputValues): PinValues {
  const values = new Map<string, Signal>();
  const byId = new Map<string, Component>();
  for (const component of circuit.components) {
    byId.set(component.id, component);
    for (const pin of [...inputPins(component.kind), ...outputPins(component.kind)]) {
      values.set(pinKey({ componentId: component.id, pin }), "X");
    }
  }

  const wiresFrom = Map.groupBy(circuit.wires, (wire) => pinKey(wire.from));
  const toCheck = [...circuit.components];

  for (let component = toCheck.pop(); component; component = toCheck.pop()) {
    if (component.kind === "OUTPUT") continue;

    const read = (pin: string) => values.get(`${component.id}:${pin}`) ?? "X";
    const result =
      component.kind === "INPUT"
        ? (inputs[component.id] ?? 0)
        : evaluateGate(component.kind, read("in0"), read("in1"));

    const outKey = pinKey({ componentId: component.id, pin: "out" });
    if (result === values.get(outKey)) continue;
    values.set(outKey, result);

    for (const wire of wiresFrom.get(outKey) ?? []) {
      values.set(pinKey(wire.to), result);
      const target = byId.get(wire.to.componentId);
      if (target) toCheck.push(target);
    }
  }
  return values;
}

/** The ids of components that feed back into themselves. */
export function findLoops(circuit: Circuit): Set<string> {
  const wiresFrom = Map.groupBy(circuit.wires, (wire) => wire.from.componentId);
  const nextIds = (id: string) => (wiresFrom.get(id) ?? []).map((wire) => wire.to.componentId);

  const inLoop = new Set<string>();
  for (const { id: start } of circuit.components) {
    // Follow the wires forward from here. Getting back to the start means a loop.
    const seen = new Set<string>();
    const toVisit = nextIds(start);
    for (let id = toVisit.pop(); id !== undefined; id = toVisit.pop()) {
      if (id === start) {
        inLoop.add(start);
        break;
      }
      if (seen.has(id)) continue;
      seen.add(id);
      toVisit.push(...nextIds(id));
    }
  }
  return inLoop;
}
