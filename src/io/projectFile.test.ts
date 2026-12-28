import { describe, expect, test } from "vitest";
import { fullAdder } from "../engine/testCircuits";
import { parseProject, serializeProject } from "./projectFile";
import type { Project } from "./projectFile";

const project: Project = {
  circuit: fullAdder,
  layout: Object.fromEntries(fullAdder.components.map((c, i) => [c.id, { x: i * 40.5, y: 10 - i }])),
};

test("export then import gives an identical circuit", () => {
  expect(parseProject(serializeProject(project))).toEqual({ ok: true, project });
});

describe("rejects bad files", () => {
  // Each case edits a good file, then says what the message should mention.
  const cases: [string, (file: any) => void, RegExp][] = [
    ["another version", (f) => (f.version = 2), /newer version/],
    ["no components", (f) => delete f.circuit.components, /component list/],
    ["unknown kind", (f) => (f.circuit.components[3].kind = "LATCH"), /LATCH/],
    ["repeated id", (f) => (f.circuit.components[1].id = "A"), /twice/],
    ["dangerous id", (f) => (f.circuit.components[0].id = "constructor"), /invalid id/],
    ["repeated name", (f) => (f.circuit.components[1].label = "A"), /already used/],
    ["missing position", (f) => delete f.layout.A, /position of A/],
    ["position isn't a number", (f) => (f.layout.A.x = "1"), /position of A/],
    ["wire to nowhere", (f) => (f.circuit.wires[0].to.componentId = "nope"), /doesn't join/],
    ["wire to an output pin", (f) => (f.circuit.wires[0].to.pin = "out"), /doesn't join/],
    ["two wires on one pin", (f) => (f.circuit.wires[1].to = f.circuit.wires[0].to), /same pin/],
  ];
  test.each(cases)("%s", (_, edit, message) => {
    const file = JSON.parse(serializeProject(project));
    edit(file);
    const result = parseProject(JSON.stringify(file));
    expect(result.ok ? "accepted" : result.error).toMatch(message);
  });
  test.each(["", "{", "null", "[]", "42"])("text that isn't a project: %j", (text) => {
    expect(parseProject(text).ok).toBe(false);
  });
});
