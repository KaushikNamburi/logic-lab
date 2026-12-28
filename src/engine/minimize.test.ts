import { describe, expect, test } from "vitest";
import { toExpression, toLatex, toText } from "./expression";
import type { Expression, Form } from "./expression";
import {
  combine,
  countLiterals,
  covers,
  findEssentials,
  findPrimeImplicants,
  minimize,
  petrick,
} from "./minimize";
import { fullAdder, xorCircuit } from "./testCircuits";
import { rowToBits, truthTable } from "./truthTable";
import type { Circuit } from "./types";

function solve(circuit: Circuit, outputId: string, form: Form): string {
  const result = truthTable(circuit, outputId);
  if (!result.ok) throw new Error("too many inputs");
  const { inputIds, outputs } = result.table;
  const wanted = form === "SOP" ? 1 : 0;
  const rows = outputs.flatMap((value, row) => (value === wanted ? [row] : []));
  return toText(toExpression(form, minimize(rows, [], inputIds.length).solution, inputIds));
}

/** Works out an expression directly, without using covers(). */
function calculate({ form, terms }: Expression, bits: Record<string, number>): number {
  const literal = (l: { name: string; primed: boolean }) => (bits[l.name] === 1) !== l.primed;
  return form === "SOP"
    ? Number(terms.some((term) => term.every(literal)))
    : Number(terms.every((term) => term.some(literal)));
}

describe("acceptance tests", () => {
  test("XOR", () => {
    expect(solve(xorCircuit, "Y", "SOP")).toBe("AB' + A'B");
    expect(solve(xorCircuit, "Y", "POS")).toBe("(A+B)(A'+B')");
  });

  test("full adder", () => {
    expect(solve(fullAdder, "Cout", "SOP")).toBe("AB + A·Cin + B·Cin");
    expect(solve(fullAdder, "Sum", "SOP")).toBe("AB·Cin + AB'·Cin' + A'B·Cin' + A'B'·Cin");
  });

  test.each([0, 1, 2, 3, 4])("every function of %i inputs matches its truth table", (n) => {
    const names = [..."ABCD"].slice(0, n);
    const size = 2 ** n;
    const bitsOf = Array.from({ length: size }, (_, row) =>
      Object.fromEntries(rowToBits(row, n).map((bit, i) => [names[i], bit])),
    );
    // Each function is one number whose bits are its truth table. Its POS
    // comes from minimizing the opposite function.
    const solutions = Array.from({ length: 2 ** size }, (_, f) => {
      const rows = bitsOf.flatMap((_, row) => ((f >> row) & 1 ? [row] : []));
      return minimize(rows, [], n).solution;
    });
    let wrong = 0;
    for (let f = 0; f < solutions.length; f++) {
      const sop = toExpression("SOP", solutions[f] ?? [], names);
      const pos = toExpression("POS", solutions[solutions.length - 1 - f] ?? [], names);
      bitsOf.forEach((bits, row) => {
        const expected = (f >> row) & 1;
        if (calculate(sop, bits) !== expected || calculate(pos, bits) !== expected) wrong++;
      });
    }
    expect(wrong).toBe(0);
  }, 60_000);
});

test("no smaller answer exists for any 3-input function", () => {
  // Brute force: try every set of terms and record the cheapest per function.
  const terms = ["0", "1", "-"].flatMap((a) =>
    ["0", "1", "-"].flatMap((b) => ["0", "1", "-"].map((c) => a + b + c)),
  );
  const masks = terms.map((t) => [0, 1, 2, 3, 4, 5, 6, 7].reduce((m, r) => (covers(t, r) ? m | (1 << r) : m), 0));
  const cheapest = new Map([[0, 0]]);
  for (let round = 0; round < 4; round++) {
    for (const [f, cost] of [...cheapest]) {
      terms.forEach((term, i) => {
        const next = f | (masks[i] ?? 0);
        const nextCost = cost + 1000 + countLiterals(term);
        if (nextCost < (cheapest.get(next) ?? Infinity)) cheapest.set(next, nextCost);
      });
    }
  }
  expect(cheapest.size).toBe(256);
  for (const [f, cost] of cheapest) {
    const rows = [0, 1, 2, 3, 4, 5, 6, 7].filter((row) => (f >> row) & 1);
    const { solution } = minimize(rows, [], 3);
    expect(solution.reduce((sum, term) => sum + 1000 + countLiterals(term), 0)).toBe(cost);
  }
});

describe("combine", () => {
  test("merges terms that differ in one place", () => {
    expect(combine("101", "111")).toBe("1-1");
    expect(combine("1-1", "0-1")).toBe("--1");
  });
  test("refuses anything else", () => {
    expect(combine("101", "110")).toBeNull();
    expect(combine("1-1", "101")).toBeNull();
    expect(combine("101", "101")).toBeNull();
  });
});

test("findPrimeImplicants records each round", () => {
  const { rounds, primes } = findPrimeImplicants([1, 3], 2);
  expect(primes).toEqual(["-1"]);
  expect(rounds).toEqual([
    [
      { ones: 1, items: [{ implicant: "01", combined: true }] },
      { ones: 2, items: [{ implicant: "11", combined: true }] },
    ],
    [{ ones: 1, items: [{ implicant: "-1", combined: false }] }],
  ]);
});

describe("minimize", () => {
  test("uses don't-cares to make terms bigger, without having to cover them", () => {
    // BCD digits 5 to 9. Codes 10 to 15 never happen.
    const { solution } = minimize([5, 6, 7, 8, 9], [10, 11, 12, 13, 14, 15], 4);
    expect(toText(toExpression("SOP", solution, [..."ABCD"]))).toBe("A + BC + BD");
    expect(minimize([], [0, 1], 1).solution).toEqual([]);
  });

  test("needs Petrick when there are no essential primes", () => {
    const result = minimize([0, 1, 2, 5, 6, 7], [], 3);
    expect(result.essentials).toEqual([]);
    expect(result.petrick?.choices).toHaveLength(6);
    expect(result.solution).toHaveLength(3);
    expect(result.solutionCount).toBe(2);
  });
});

describe("writing expressions", () => {
  test("constants", () => {
    expect(toText(toExpression("SOP", [], ["A"]))).toBe("0");
    expect(toText(toExpression("SOP", ["-"], ["A"]))).toBe("1");
    expect(toText(toExpression("POS", [], ["A"]))).toBe("1");
    expect(toText(toExpression("POS", ["-"], ["A"]))).toBe("0");
  });
  test("single letters in POS need no brackets", () => {
    expect(toText(toExpression("POS", ["0--", "-01"], ["A", "B", "C"]))).toBe("A(B+C')");
    expect(toText(toExpression("POS", ["00"], ["A", "B"]))).toBe("A+B");
  });
  test("LaTeX handles long names", () => {
    expect(toLatex(toExpression("SOP", ["10"], ["A", "C_in"]))).toBe("A \\cdot \\mathit{C\\_in}'");
  });
});

test("findEssentials picks primes that are alone in covering a row", () => {
  // Row 7 needs "11-" or "1-1"; only "1-1" covers row 5 and only "0-0" covers 0 and 2.
  expect(findEssentials(["0-0", "11-", "1-1"], [0, 2, 5, 7])).toEqual(["0-0", "1-1"]);
  expect(findEssentials(["00-", "0-1"], [1])).toEqual([]);
});

describe("petrick", () => {
  const asSets = (covers: string[][]) => covers.map((cover) => cover.toSorted().join(" ")).sort();

  test("prefers one prime that covers everything", () => {
    expect(petrick([["1-1", "11-"], ["11-", "-10"]])).toEqual([["11-"]]);
  });
  test("breaks ties by using fewer literals", () => {
    expect(petrick([["1--", "101"]])).toEqual([["1--"]]);
  });
  test("returns every cheapest cover", () => {
    // A ring where each row has two choices, so taking every other prime works.
    const ring = [["00-", "-00"], ["00-", "0-1"], ["0-1", "-11"], ["-11", "11-"], ["11-", "1-0"], ["1-0", "-00"]];
    expect(asSets(petrick(ring))).toEqual(asSets([["00-", "-11", "1-0"], ["-00", "0-1", "11-"]]));
  });
});
