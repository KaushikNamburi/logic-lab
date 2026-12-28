import type { Implicant } from "./minimize";

export type Form = "SOP" | "POS";
export type Literal = { name: string; primed: boolean };

/** SOP is an OR of ANDed literals; POS is an AND of ORed literals. */
export type Expression = { form: Form; terms: Literal[][] };

/** The bit that puts a prime on a letter. It flips between the two forms. */
function primedBit(form: Form): "0" | "1" {
  return form === "SOP" ? "0" : "1";
}

/** Textbook order: plain letters before primed ones, then missing ones. */
export function sortTerms(form: Form, implicants: readonly Implicant[]): Implicant[] {
  const rank = (implicant: Implicant) =>
    [...implicant].map((bit) => (bit === "-" ? 2 : bit === primedBit(form) ? 1 : 0)).join("");
  return implicants.toSorted((a, b) => (rank(a) < rank(b) ? -1 : 1));
}

/**
 * Turns covering terms into an expression.
 *
 * For SOP the terms cover the 1s, and "10" reads as AB'. For POS they cover
 * the 0s: "10" is AB' of F', and by De Morgan it becomes (A'+B) in F. So the
 * primes flip between the two forms.
 */
export function toExpression(
  form: Form,
  implicants: readonly Implicant[],
  names: readonly string[],
): Expression {
  const terms = sortTerms(form, implicants).map((implicant) =>
    names.flatMap((name, i) =>
      implicant[i] === "-" ? [] : [{ name, primed: implicant[i] === primedBit(form) }],
    ),
  );
  return { form, terms };
}

/** Puts text side by side to mean AND, with a dot where names would run together. */
function joinAnd(parts: { text: string; needsDot: boolean }[], dot: string): string {
  return parts.reduce((result, part, i) => {
    const previous = parts[i - 1];
    if (!previous) return part.text;
    return result + (previous.needsDot || part.needsDot ? dot : "") + part.text;
  }, "");
}

function format(
  { form, terms }: Expression,
  style: { literal: (literal: Literal) => string; dot: string },
): string {
  // No terms at all: an empty sum is 0 and an empty product is 1.
  // One term with no literals: it covers every row.
  if (terms.length === 0) return form === "SOP" ? "0" : "1";
  if (terms.some((term) => term.length === 0)) return form === "SOP" ? "1" : "0";

  const andPart = (literal: Literal) => ({
    text: style.literal(literal),
    needsDot: literal.name.length > 1,
  });
  if (form === "SOP") {
    return terms.map((term) => joinAnd(term.map(andPart), style.dot)).join(" + ");
  }
  const sums = terms.map((term) => {
    const [only] = term;
    if (term.length === 1 && only) return andPart(only);
    const sum = term.map(style.literal).join("+");
    return { text: terms.length === 1 ? sum : `(${sum})`, needsDot: false };
  });
  return joinAnd(sums, style.dot);
}

export function toText(expression: Expression): string {
  return format(expression, {
    literal: ({ name, primed }) => name + (primed ? "'" : ""),
    dot: "·",
  });
}

export function nameToLatex(name: string): string {
  return name.length === 1 ? name : `\\mathit{${name.replaceAll("_", "\\_")}}`;
}

export function toLatex(expression: Expression): string {
  return format(expression, {
    literal: ({ name, primed }) => nameToLatex(name) + (primed ? "'" : ""),
    dot: " \\cdot ",
  });
}
