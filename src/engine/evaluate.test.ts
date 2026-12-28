import { describe, expect, test } from "vitest";
import { evaluateCircuit, findLoops } from "./evaluate";
import { buildCircuit, fullAdder } from "./testCircuits";

describe("evaluateCircuit", () => {
  test("adds 1 + 1 + 0 with the full adder", () => {
    const values = evaluateCircuit(fullAdder, { A: 1, B: 1, Cin: 0 });
    expect(values.get("Sum:in0")).toBe(0);
    expect(values.get("Cout:in0")).toBe(1);
  });

  test("inputs nobody has set are 0", () => {
    const circuit = buildCircuit([["INPUT", "A"], ["NOT", "n", "A"], ["OUTPUT", "Y", "n"]]);
    expect(evaluateCircuit(circuit, {}).get("Y:in0")).toBe(1);
  });

  test("an unconnected pin is X, but a 0 on an AND still wins", () => {
    const circuit = buildCircuit([["INPUT", "A"], ["AND", "g", "A"], ["OUTPUT", "Y", "g"]]);
    expect(evaluateCircuit(circuit, { A: 1 }).get("Y:in0")).toBe("X");
    expect(evaluateCircuit(circuit, { A: 0 }).get("Y:in0")).toBe(0);
  });

  test("a loop reads X unless an input forces it", () => {
    const loop = buildCircuit([["INPUT", "A"], ["NAND", "g", "A", "g"], ["OUTPUT", "Y", "g"]]);
    expect(evaluateCircuit(loop, { A: 1 }).get("Y:in0")).toBe("X");
    expect(evaluateCircuit(loop, { A: 0 }).get("Y:in0")).toBe(1);
  });

  test("handles a long chain of gates", () => {
    const chain = buildCircuit([
      ["INPUT", "g0"],
      ...Array.from({ length: 501 }, (_, i): ["NOT", string, string] => ["NOT", `g${i + 1}`, `g${i}`]),
    ]);
    expect(evaluateCircuit(chain, { g0: 0 }).get("g501:out")).toBe(1);
  });
});

describe("findLoops", () => {
  test("finds none in a normal circuit", () => {
    expect(findLoops(fullAdder).size).toBe(0);
  });

  test("reports only the gates in the loop, not those it feeds", () => {
    const latch = buildCircuit([
      ["INPUT", "S"],
      ["INPUT", "R"],
      ["NOR", "q", "R", "nq"],
      ["NOR", "nq", "S", "q"],
      ["NOT", "after", "q"],
      ["OUTPUT", "Q", "after"],
    ]);
    expect([...findLoops(latch)].sort()).toEqual(["nq", "q"]);
  });

  test("a gate wired between two loops is not in one", () => {
    const circuit = buildCircuit([
      ["NOT", "a", "a"],
      ["NOT", "middle", "a"],
      ["AND", "b", "middle", "b"],
    ]);
    expect([...findLoops(circuit)].sort()).toEqual(["a", "b"]);
  });
});
