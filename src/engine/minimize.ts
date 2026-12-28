import { rowToBits } from "./truthTable";

/**
 * One product term, with one character per input: "1-0" means A=1, B=either,
 * C=0. It covers every row that matches it.
 */
export type Implicant = string;

/**
 * Petrick's method grows very fast. Timed on random functions, 5 inputs took
 * under 0.1 seconds at worst, while 6 inputs sometimes took over 10 seconds.
 */
export const MAX_MINIMIZE_INPUTS = 5;

export type RoundItem = { implicant: Implicant; combined: boolean };
/** One pass of combining, with terms grouped by how many 1s they have. */
export type Round = { ones: number; items: RoundItem[] }[];

export type Petrick = {
  /** One list per uncovered row: the primes that could cover it. */
  choices: { row: number; primes: Implicant[] }[];
  /** Every cheapest way to cover all of those rows. */
  cheapest: Implicant[][];
};

/** The answer, plus each step on the way to it. */
export type Minimization = {
  rows: number[];
  rounds: Round[];
  primes: Implicant[];
  essentials: Implicant[];
  /** null when the essential primes already cover every row. */
  petrick: Petrick | null;
  solution: Implicant[];
  /** How many different answers are equally small, including this one. */
  solutionCount: number;
};

export function rowToImplicant(row: number, inputCount: number): Implicant {
  return rowToBits(row, inputCount).join("");
}

/**
 * Merges two terms that differ in exactly one place, where one has 0 and the
 * other has 1: "101" and "111" give "1-1". Returns null if they can't merge.
 */
export function combine(a: Implicant, b: Implicant): Implicant | null {
  let differentAt = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (a[i] === "-" || b[i] === "-" || differentAt !== -1) return null;
    differentAt = i;
  }
  if (differentAt === -1) return null;
  return `${a.slice(0, differentAt)}-${a.slice(differentAt + 1)}`;
}

/** True if the term covers this row: every character matches or is "-". */
export function covers(implicant: Implicant, row: number): boolean {
  const bits = rowToImplicant(row, implicant.length);
  return [...implicant].every((character, i) => character === "-" || character === bits[i]);
}

export function countLiterals(implicant: Implicant): number {
  return implicant.replaceAll("-", "").length;
}

function countOnes(implicant: Implicant): number {
  return implicant.replaceAll(/[^1]/g, "").length;
}

/** Combines terms again and again. Terms that never combine are prime. */
export function findPrimeImplicants(
  rows: readonly number[],
  inputCount: number,
): { rounds: Round[]; primes: Implicant[] } {
  const rounds: Round[] = [];
  const primes: Implicant[] = [];
  let current = new Set(rows.map((row) => rowToImplicant(row, inputCount)));

  while (current.size > 0) {
    const groups = Map.groupBy(current, countOnes);
    const combined = new Set<Implicant>();
    const next = new Set<Implicant>();

    // Terms that differ by one bit have 1-counts that differ by one, so only
    // neighbouring groups need comparing.
    for (const [ones, group] of groups) {
      for (const a of group) {
        for (const b of groups.get(ones + 1) ?? []) {
          const merged = combine(a, b);
          if (merged === null) continue;
          combined.add(a).add(b);
          next.add(merged);
        }
      }
    }

    rounds.push(
      [...groups]
        .sort(([a], [b]) => a - b)
        .map(([ones, group]) => ({
          ones,
          items: group.map((implicant) => ({ implicant, combined: combined.has(implicant) })),
        })),
    );
    primes.push(...[...current].filter((implicant) => !combined.has(implicant)));
    current = next;
  }
  return { rounds, primes };
}

/** Primes that are the only one covering some row, so they must be used. */
export function findEssentials(primes: readonly Implicant[], rows: readonly number[]): Implicant[] {
  const essentials = new Set<Implicant>();
  for (const row of rows) {
    const covering = primes.filter((prime) => covers(prime, row));
    if (covering.length === 1 && covering[0] !== undefined) essentials.add(covering[0]);
  }
  return primes.filter((prime) => essentials.has(prime));
}

/** A quick cover that may not be the smallest: keep taking the best prime. */
function greedyCoverSize(choices: readonly Implicant[][]): number {
  let left = [...choices];
  let size = 0;
  while (left.length > 0) {
    const counts = new Map<Implicant, number>();
    for (const prime of left.flat()) counts.set(prime, (counts.get(prime) ?? 0) + 1);
    const best = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    left = left.filter((primes) => !primes.includes(best));
    size++;
  }
  return size;
}

/**
 * Petrick's method. Each uncovered row needs one of its primes, so a full
 * cover is (P1 + P2)(P2 + P3)... Multiplying that out gives every cover, and
 * we keep the ones with the fewest terms, then the fewest literals.
 *
 * Multiplied out in full, the list can reach millions. So a partial product is
 * dropped as soon as it can't end up as small as a cover we already know.
 */
export function petrick(choices: readonly Implicant[][]): Implicant[][] {
  // Sets of primes and sets of rows are both stored as the bits of a bigint.
  const rowsOf = new Map<Implicant, bigint>();
  choices.forEach((primes, i) => {
    for (const prime of primes) rowsOf.set(prime, (rowsOf.get(prime) ?? 0n) | (1n << BigInt(i)));
  });
  const primes = [...rowsOf.keys()];
  const bitOf = new Map(primes.map((prime, i) => [prime, 1n << BigInt(i)]));

  const maxSize = greedyCoverSize(choices);
  const mostRowsPerPrime = Math.max(...[...rowsOf.values()].map(countBits));

  // Each product maps to the rows it covers. Shortest choices go first to keep
  // the list small while multiplying.
  let products = new Map<bigint, bigint>([[0n, 0n]]);
  const order = choices.map((_, i) => i).sort((a, b) => lengthOf(choices[a]) - lengthOf(choices[b]));
  for (const i of order) {
    const next = new Map<bigint, bigint>();
    for (const [product, covered] of products) {
      // P1(P1 + P2) = P1: this product already covers the row.
      if (covered & (1n << BigInt(i))) {
        next.set(product, covered);
        continue;
      }
      const size = countBits(product) + 1;
      for (const prime of choices[i] ?? []) {
        const nowCovered = covered | (rowsOf.get(prime) ?? 0n);
        const rowsLeft = choices.length - countBits(nowCovered);
        if (size + Math.ceil(rowsLeft / mostRowsPerPrime) > maxSize) continue;
        next.set(product | (bitOf.get(prime) ?? 0n), nowCovered);
      }
    }
    products = next;
  }

  const covers = [...products.keys()].map((product) =>
    primes.filter((prime) => product & (bitOf.get(prime) ?? 0n)),
  );
  const cost = (cover: Implicant[]) =>
    cover.length * 1000 + cover.reduce((sum, prime) => sum + countLiterals(prime), 0);
  const lowest = covers.reduce((low, cover) => Math.min(low, cost(cover)), Infinity);
  return covers.filter((cover) => cost(cover) === lowest);
}

function lengthOf(list: readonly unknown[] | undefined): number {
  return list?.length ?? 0;
}

function countBits(bits: bigint): number {
  let count = 0;
  for (let left = bits; left; left &= left - 1n) count++;
  return count;
}

/**
 * Finds a smallest set of terms covering every row in `rows` and no other row,
 * except that rows in `dontCares` may be covered or not. For SOP pass the rows
 * that output 1; for POS pass the rows that output 0.
 */
export function minimize(
  rows: readonly number[],
  dontCares: readonly number[],
  inputCount: number,
): Minimization {
  // Don't-cares help terms grow, but never need covering themselves.
  const { rounds, primes } = findPrimeImplicants([...rows, ...dontCares], inputCount);
  const useful = primes.filter((prime) => rows.some((row) => covers(prime, row)));
  const essentials = findEssentials(useful, rows);
  const uncovered = rows.filter((row) => !essentials.some((prime) => covers(prime, row)));

  const steps = { rows: [...rows], rounds, primes: useful, essentials };
  if (uncovered.length === 0) {
    return { ...steps, petrick: null, solution: essentials, solutionCount: 1 };
  }
  const choices = uncovered.map((row) => ({
    row,
    primes: useful.filter((prime) => covers(prime, row)),
  }));
  const cheapest = petrick(choices.map((choice) => choice.primes));
  return {
    ...steps,
    petrick: { choices, cheapest },
    solution: [...essentials, ...(cheapest[0] ?? [])],
    solutionCount: cheapest.length,
  };
}
