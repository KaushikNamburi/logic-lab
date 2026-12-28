import { describe, expect, test } from "vitest";
import { buildCircuit, fullAdder, xorCircuit } from "./testCircuits";
import { findUnknownCauses, rowToBits, truthTable } from "./truthTable";
import type { ComponentKind } from "./types";

/** An AND chain with this many inputs. */
function wideAnd(count: number) {
  const parts: [ComponentKind, string, ...string[]][] = [];
  for (let i = 0; i < count; i++) parts.push(["INPUT", `i${i}`]);
  for (let i = 1; i < count; i++) parts.push(["AND", `g${i}`, i === 1 ? "i0" : `g${i - 1}`, `i${i}`]);
  parts.push(["OUTPUT", "Y", `g${count - 1}`]);
  return buildCircuit(parts);
}

test("rowToBits puts the first input leftmost", () => {
  expect(rowToBits(5, 4)).toEqual([0, 1, 0, 1]);
  expect(rowToBits(0, 3)).toEqual([0, 0, 0]);
  expect(rowToBits(0, 0)).toEqual([]);
});

describe("truthTable", () => {
  test("XOR", () => {
    expect(truthTable(xorCircuit, "Y")).toEqual({
      ok: true,
      table: { inputIds: ["A", "B"], outputs: [0, 1, 1, 0] },
    });
  });

  test("full adder", () => {
    expect(truthTable(fullAdder, "Sum")).toMatchObject({ table: { outputs: [0, 1, 1, 0, 1, 0, 0, 1] } });
    expect(truthTable(fullAdder, "Cout")).toMatchObject({ table: { outputs: [0, 0, 0, 1, 0, 1, 1, 1] } });
  });

  test("leaves out inputs that don't reach the output", () => {
    const circuit = buildCircuit([["INPUT", "A"], ["INPUT", "B"], ["OUTPUT", "Y", "B"]]);
    expect(truthTable(circuit, "Y")).toMatchObject({ table: { inputIds: ["B"], outputs: [0, 1] } });
  });

  test("an unwired output is one row of X", () => {
    const circuit = buildCircuit([["OUTPUT", "Y"]]);
    expect(truthTable(circuit, "Y")).toEqual({ ok: true, table: { inputIds: [], outputs: ["X"] } });
  });

  test("allows 12 inputs and refuses 13", () => {
    const twelve = truthTable(wideAnd(12), "Y");
    expect(twelve.ok && twelve.table.outputs.length).toBe(4096);
    expect(twelve.ok && twelve.table.outputs.filter((value) => value === 1).length).toBe(1);
    expect(truthTable(wideAnd(13), "Y")).toEqual({ ok: false, inputCount: 13 });
  });
});

test("findUnknownCauses lists unconnected pins and loops feeding the output", () => {
  const circuit = buildCircuit([
    ["INPUT", "A"],
    ["AND", "g", "A"],
    ["OR", "h", "g", "h"],
    ["NOT", "elsewhere"],
    ["OUTPUT", "Y", "h"],
  ]);
  expect(findUnknownCauses(circuit, "Y")).toEqual({
    unconnected: [{ componentId: "g", pin: "in1" }],
    loop: ["h"],
  });
});
