import { useState } from "react";
import { rowToBits } from "../engine/truthTable";
import type { Signal } from "../engine/types";
import { signalClass } from "./liveValues";

const ROWS_AT_FIRST = 64;

type Props = { names: string[]; outputName: string; outputs: Signal[]; currentRow: number };

export function TruthTableView({ names, outputName, outputs, currentRow }: Props) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? outputs : outputs.slice(0, ROWS_AT_FIRST);
  return (
    <section>
      <h2>Truth table</h2>
      <div className="table-scroll">
        <table className="truth-table">
          <thead>
            <tr>
              <th scope="col">Row</th>
              {names.map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
              <th scope="col" className="output-column">
                {outputName}
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((output, row) => (
              <tr key={row} className={row === currentRow ? "current" : undefined}>
                <td className="row-number">{row}</td>
                {rowToBits(row, names.length).map((bit, i) => (
                  <td key={names[i]}>{bit}</td>
                ))}
                <td className={`output-column ${signalClass(output)}`}>{output}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length < outputs.length && (
        <button type="button" onClick={() => setShowAll(true)}>
          Show all {outputs.length} rows
        </button>
      )}
    </section>
  );
}
