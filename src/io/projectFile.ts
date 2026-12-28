import { COMPONENT_KINDS, EMPTY_CIRCUIT, addComponent, canConnect, labelProblem, pinKey } from "../engine/circuit";
import type { Circuit, ComponentKind, PinRef } from "../engine/types";
import type { Point } from "../wiring/wirePath";

/** Where each component sits on the canvas, by component id. */
export type Layout = Readonly<Record<string, Point>>;

/** The corners of each wire, by wire id, from its output pin to its input pin. */
export type Corners = Readonly<Record<string, readonly Point[]>>;

export type Project = { circuit: Circuit; layout: Layout; corners: Corners };

/** The saved format. Version 1 had no corners, and still opens. */
type ProjectFile = { version: 2 } & Project;

export type ParseResult = { ok: true; project: Project } | { ok: false; error: string };

export function serializeProject({ circuit, layout, corners }: Project): string {
  const file: ProjectFile = { version: 2, circuit, layout, corners };
  return JSON.stringify(file, null, 2);
}

type JsonObject = Record<string, unknown>;

class BadFile extends Error {}

function asObject(value: unknown, what: string): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadFile(`${what} is missing or isn't an object.`);
  }
  return value as JsonObject;
}

function asList(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new BadFile(`${what} is missing or isn't a list.`);
  return value;
}

function asId(value: unknown, what: string, used: Set<string>): string {
  // `in {}` rejects names every JavaScript object already has, like "constructor".
  if (typeof value !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(value) || value in {}) {
    throw new BadFile(`${what} has an invalid id.`);
  }
  if (used.has(value)) throw new BadFile(`The id ${value} is used twice.`);
  used.add(value);
  return value;
}

function asPin(value: unknown, what: string): PinRef {
  const { componentId, pin } = asObject(value, what);
  if (typeof componentId !== "string" || typeof pin !== "string") {
    throw new BadFile(`${what} doesn't name a pin.`);
  }
  return { componentId, pin };
}

function asPoint(value: unknown, what: string): Point {
  const { x, y } = asObject(value, what);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new BadFile(`${what} isn't a number.`);
  return { x: x as number, y: y as number };
}

function asKind(value: unknown): ComponentKind {
  const kind = COMPONENT_KINDS.find((known) => known === value);
  if (!kind) throw new BadFile(`Unknown component type: ${String(value)}.`);
  return kind;
}

function readProject(text: string): Project {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BadFile("It isn't valid JSON.");
  }
  const file = asObject(json, "The project");
  if (file.version !== 1 && file.version !== 2) throw new BadFile("It isn't a Logic Lab file, or it's from a newer version.");

  const circuitJson = asObject(file.circuit, "The circuit");
  const layoutJson = asObject(file.layout, "The layout");
  const cornersJson = file.version === 1 ? {} : asObject(file.corners, "The list of wire corners");
  const layout: Record<string, Point> = {};
  const corners: Record<string, Point[]> = {};
  const usedIds = new Set<string>();
  let circuit = EMPTY_CIRCUIT;

  for (const item of asList(circuitJson.components, "The component list")) {
    const json = asObject(item, "A component");
    const id = asId(json.id, "A component", usedIds);
    const kind = asKind(json.kind);
    const label = json.label;
    if (typeof label !== "string") throw new BadFile(`Component ${id} has no label.`);
    if (kind === "INPUT" || kind === "OUTPUT") {
      const problem = labelProblem(circuit, id, label);
      if (problem) throw new BadFile(problem);
    } else if (label !== "") {
      throw new BadFile(`Gate ${id} shouldn't have a label.`);
    }
    circuit = addComponent(circuit, { id, kind, label });

    layout[id] = asPoint(layoutJson[id], `The position of ${id}`);
  }

  const usedPins = new Set<string>();
  const wires = asList(circuitJson.wires, "The wire list").map((item) => {
    const json = asObject(item, "A wire");
    const id = asId(json.id, "A wire", usedIds);
    const from = asPin(json.from, `The start of wire ${id}`);
    const to = asPin(json.to, `The end of wire ${id}`);
    if (!canConnect(circuit, from, to)) throw new BadFile(`Wire ${id} doesn't join an output to an input.`);
    if (usedPins.has(pinKey(to))) throw new BadFile(`Two wires go to the same pin (${pinKey(to)}).`);
    usedPins.add(pinKey(to));
    if (cornersJson[id] !== undefined) {
      corners[id] = asList(cornersJson[id], `The corners of wire ${id}`).map((corner) =>
        asPoint(corner, `A corner of wire ${id}`),
      );
    }
    return { id, from, to };
  });
  return { circuit: { ...circuit, wires }, layout, corners };
}

/** Reads a saved project, checking everything, since files can be hand-edited. */
export function parseProject(text: string): ParseResult {
  try {
    return { ok: true, project: readProject(text) };
  } catch (error) {
    if (error instanceof BadFile) return { ok: false, error: error.message };
    throw error;
  }
}
