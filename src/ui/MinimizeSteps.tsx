import { nameToLatex, toExpression, toLatex } from "../engine/expression";
import type { Form } from "../engine/expression";
import { covers } from "../engine/minimize";
import type { Implicant, Minimization, Petrick } from "../engine/minimize";
import { MathText } from "./MathText";

type Props = { form: Form; names: string[]; outputName: string; result: Minimization };

const MAX_COVERS_SHOWN = 6;

/** The Quine-McCluskey steps, using the same names and order as in class. */
export function MinimizeSteps({ form, names, outputName, result }: Props) {
  const { rows, rounds, primes, essentials, petrick, solution, solutionCount } = result;
  const target = form === "SOP" ? 1 : 0;
  const output = nameToLatex(outputName);
  // POS works on the 0s, which means it first solves for the opposite of F.
  const solvedFor = form === "SOP" ? output : `${output}'`;
  const product = (implicant: Implicant) => toLatex(toExpression("SOP", [implicant], names));
  const answer = `${output} = ${toLatex(toExpression(form, solution, names))}`;

  if (rows.length === 0) {
    return (
      <p>
        {outputName} is never {target}, so there is nothing to group: <MathText latex={answer} />
      </p>
    );
  }

  return (
    <ol className="steps">
      <li>
        <h3>List the rows where {outputName} is {target}</h3>
        <p>
          <MathText latex={`${form === "SOP" ? "\\sum m" : "\\prod M"}(${rows.join(", ")})`} />
        </p>
        {form === "POS" && (
          <p>
            Grouping the 0s gives an SOP for the opposite, <MathText latex={solvedFor} />. The last
            step turns it into a POS for <MathText latex={output} />.
          </p>
        )}
      </li>

      <li>
        <h3>Combine terms that differ in one bit</h3>
        <p>
          The changing bit becomes a dash, because it doesn't matter. A tick means the term was
          combined. A star means it never was, so it is a <strong>prime implicant</strong>.
        </p>
        <div className="rounds">
          {rounds.map((round, i) => (
            <table key={i}>
              <caption>{i === 0 ? "Start" : `Round ${i}`}</caption>
              {round.map(({ ones, items }) => (
                <tbody key={ones}>
                  {items.map(({ implicant, combined }) => (
                    <tr key={implicant}>
                      <td className="pattern">{implicant || "1"}</td>
                      <td aria-label={combined ? "combined" : "prime"}>{combined ? "✓" : "★"}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          ))}
        </div>
      </li>

      <li>
        <h3>See which rows each prime covers</h3>
        <PrimeChart {...{ rows, primes, essentials, product }} />
        <p>
          {essentials.length > 0
            ? "A circled mark is the only one in its column. That prime is essential: nothing else covers that row, so it must be used."
            : "Every row is covered by at least two primes, so none of them is essential."}
        </p>
      </li>

      {petrick && (
        <li>
          <h3>Cover what is left with Petrick's method</h3>
          <PetrickSteps petrick={petrick} primes={primes} />
        </li>
      )}

      <li>
        <h3>Write the answer</h3>
        {!petrick && <p>The essential primes cover every row, so they are the whole answer.</p>}
        {form === "POS" && (
          <p>
            <MathText latex={`${solvedFor} = ${toLatex(toExpression("SOP", solution, names))}`} />
            <br />
            By De Morgan's law, taking the opposite swaps AND with OR and flips every literal:
          </p>
        )}
        <p>
          <MathText latex={answer} />
        </p>
        {solutionCount > 1 && (
          <p>There are {solutionCount} answers of this size. This is one of them.</p>
        )}
      </li>
    </ol>
  );
}

function PrimeChart({
  rows,
  primes,
  essentials,
  product,
}: Pick<Minimization, "rows" | "primes" | "essentials"> & { product: (i: Implicant) => string }) {
  return (
    <div className="table-scroll">
      <table className="prime-chart">
        <thead>
          <tr>
            <th scope="col" colSpan={2}>
              Prime
            </th>
            {rows.map((row) => (
              <th key={row} scope="col">
                {row}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {primes.map((prime, i) => (
            <tr key={prime} className={essentials.includes(prime) ? "essential" : undefined}>
              <th scope="row">
                <MathText latex={`P_{${i + 1}}`} />
              </th>
              <td>
                <MathText latex={product(prime)} />
              </td>
              {rows.map((row) => {
                if (!covers(prime, row)) return <td key={row} />;
                const isOnly = primes.every((other) => other === prime || !covers(other, row));
                return (
                  <td key={row}>
                    <span className={isOnly ? "mark only" : "mark"}>×</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PetrickSteps({ petrick, primes }: { petrick: Petrick; primes: Implicant[] }) {
  const name = (prime: Implicant) => `P_{${primes.indexOf(prime) + 1}}`;
  const inOrder = (cover: Implicant[]) => primes.filter((prime) => cover.includes(prime));
  const { choices, cheapest } = petrick;
  return (
    <>
      <p>
        Rows still to cover: {choices.map((choice) => choice.row).join(", ")}. Each needs at least
        one of its primes, and all of these must be true at once:
      </p>
      <p>
        {choices.map(({ row, primes: options }) => (
          <span key={row}>
            <MathText latex={`(${options.map(name).join("+")})`} />{" "}
          </span>
        ))}
      </p>
      <p>Multiply that out, then keep the products with the fewest primes and fewest literals:</p>
      <ul>
        {cheapest.slice(0, MAX_COVERS_SHOWN).map((cover, i) => (
          <li key={cover.join(" ")}>
            <MathText latex={inOrder(cover).map(name).join("\\,")} />
            {i === 0 && cheapest.length > 1 && " (used here)"}
          </li>
        ))}
      </ul>
      {cheapest.length > MAX_COVERS_SHOWN && (
        <p>…and {cheapest.length - MAX_COVERS_SHOWN} more of the same size.</p>
      )}
    </>
  );
}
