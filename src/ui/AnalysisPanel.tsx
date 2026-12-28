import { useMemo, useState } from "react";
import { findComponent, inputPins, pinKey } from "../engine/circuit";
import { nameToLatex, sortTerms, toExpression, toLatex } from "../engine/expression";
import type { Form } from "../engine/expression";
import { MAX_KMAP_INPUTS, MIN_KMAP_INPUTS } from "../engine/kmap";
import { MAX_MINIMIZE_INPUTS, minimize } from "../engine/minimize";
import { MAX_TABLE_INPUTS, findUnknownCauses, truthTable } from "../engine/truthTable";
import type { TruthTable } from "../engine/truthTable";
import type { Circuit, Component, PinRef } from "../engine/types";
import { useProject } from "../store/instance";
import { KMapView, groupColor } from "./KMapView";
import { MathText } from "./MathText";
import { MinimizeSteps } from "./MinimizeSteps";
import { TruthTableView } from "./TruthTableView";

export function AnalysisPanel() {
  const circuit = useProject((state) => state.circuit);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const outputs = circuit.components.filter((component) => component.kind === "OUTPUT");
  // Falls back to the first output when the chosen one has been deleted.
  const output = outputs.find((component) => component.id === chosenId) ?? outputs[0];

  return (
    <aside className="analysis" aria-label="Analysis">
      {output ? (
        <>
          <div className="switch" role="group" aria-label="Output to analyse">
            {outputs.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={id === output.id} onClick={() => setChosenId(id)}>
                {label}
              </button>
            ))}
          </div>
          <OutputAnalysis key={output.id} circuit={circuit} output={output} />
        </>
      ) : (
        <p className="note">Add an OUTPUT and wire it up to see its truth table, K-map and simplest form.</p>
      )}
    </aside>
  );
}

function OutputAnalysis({ circuit, output }: { circuit: Circuit; output: Component }) {
  const inputs = useProject((state) => state.inputs);
  const result = useMemo(() => truthTable(circuit, output.id), [circuit, output.id]);

  if (!result.ok) {
    return (
      <p className="note">
        {output.label} depends on {result.inputCount} inputs. Truth tables stop at {MAX_TABLE_INPUTS},
        because every extra input doubles the number of rows.
      </p>
    );
  }

  const { table } = result;
  const names = table.inputIds.map((id) => findComponent(circuit, id)?.label ?? "?");
  // The switches, read as a binary number, give the current row.
  const currentRow = table.inputIds.reduce((row, id) => row * 2 + (inputs[id] ?? 0), 0);

  return (
    <>
      {table.outputs.includes("X") ? (
        <UnknownNote circuit={circuit} output={output} />
      ) : names.length > MAX_MINIMIZE_INPUTS ? (
        <p className="note">
          {output.label} depends on {names.length} inputs. K-maps go up to {MAX_KMAP_INPUTS} and
          simplifying goes up to {MAX_MINIMIZE_INPUTS}, because the exact method gets very slow
          after that.
        </p>
      ) : (
        <Simplified table={table} names={names} outputName={output.label} currentRow={currentRow} />
      )}
      <TruthTableView names={names} outputName={output.label} outputs={table.outputs} currentRow={currentRow} />
    </>
  );
}

function UnknownNote({ circuit, output }: { circuit: Circuit; output: Component }) {
  const { unconnected, loop } = findUnknownCauses(circuit, output.id);
  const describe = ({ componentId, pin }: PinRef) => {
    const component = findComponent(circuit, componentId);
    if (!component) return null;
    const hasTwoInputs = inputPins(component.kind).length === 2;
    const which = !hasTwoInputs ? "input" : pin === "in0" ? "first input" : "second input";
    return `${component.label || `${component.kind} gate`}: the ${which} isn't connected.`;
  };
  return (
    <div className="note">
      <p>{output.label} is X (unknown) in some rows, so it can't be simplified yet.</p>
      <ul>
        {unconnected.map((pin) => (
          <li key={pinKey(pin)}>{describe(pin)}</li>
        ))}
        {loop.length > 0 && <li>It depends on a feedback loop, outlined in red.</li>}
      </ul>
    </div>
  );
}

type SimplifiedProps = { table: TruthTable; names: string[]; outputName: string; currentRow: number };

function Simplified({ table, names, outputName, currentRow }: SimplifiedProps) {
  const [form, setForm] = useState<Form>("SOP");
  const answers = useMemo(() => {
    const rowsWith = (value: 0 | 1) =>
      table.outputs.flatMap((output, row) => (output === value ? [row] : []));
    return {
      SOP: minimize(rowsWith(1), [], table.inputIds.length),
      POS: minimize(rowsWith(0), [], table.inputIds.length),
    };
  }, [table]);

  const result = answers[form];
  const groups = sortTerms(form, result.solution);
  const hasKMap = names.length >= MIN_KMAP_INPUTS && names.length <= MAX_KMAP_INPUTS;
  const latexFor = (which: Form) =>
    `${nameToLatex(outputName)} = ${toLatex(toExpression(which, answers[which].solution, names))}`;

  return (
    <>
      <section>
        <h2>Simplest form</h2>
        <dl className="answers">
          <dt>SOP</dt>
          <dd><MathText latex={latexFor("SOP")} /></dd>
          <dt>POS</dt>
          <dd><MathText latex={latexFor("POS")} /></dd>
        </dl>
        <div className="switch" role="group" aria-label="Form to explain">
          <button type="button" aria-pressed={form === "SOP"} onClick={() => setForm("SOP")}>
            SOP: group the 1s
          </button>
          <button type="button" aria-pressed={form === "POS"} onClick={() => setForm("POS")}>
            POS: group the 0s
          </button>
        </div>
      </section>
      <section>
        <h2>K-map</h2>
        {hasKMap ? (
          <>
            <KMapView names={names} outputs={table.outputs} groups={groups} currentRow={currentRow} />
            <ul className="legend">
              {groups.map((group, i) => (
                <li key={group}>
                  <span className="legend-color" style={{ background: groupColor(i) }} />
                  <MathText latex={toLatex(toExpression(form, [group], names))} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>K-maps are for {MIN_KMAP_INPUTS} to {MAX_KMAP_INPUTS} inputs. This output depends on {names.length}.</p>
        )}
      </section>
      <section>
        <h2>Steps</h2>
        <MinimizeSteps form={form} names={names} outputName={outputName} result={result} />
      </section>
    </>
  );
}
